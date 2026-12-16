// 한글(HWP 5.0 바이너리) 견적서 파싱
// CFB(OLE) 컨테이너 → BodyText/Section* (raw deflate 해제) → 레코드 스트림에서 표(tbl)·문단 텍스트 추출
// 표 추출이 불완전하면 PrvText(미리보기 텍스트)와 원문 텍스트를 함께 돌려준다.
import CFB from 'cfb'
import { inflateSync, unzlibSync } from 'fflate'
import { gridToImport, parseDelimited } from './parseTable.js'
import { headerScoreOf } from './rowBuilder.js'

const TAG = {
  PARA_TEXT: 67,
  CTRL_HEADER: 71,
  LIST_HEADER: 72,
  TABLE: 77
}

// 인라인 컨트롤(0x0001~0x001F 중 탭·줄바꿈·문단끝 제외)은 8 wchar(16바이트) 블록
function skipInline(code) {
  return code > 0 && code < 32 && code !== 9 && code !== 10 && code !== 13
}

function decodeParaText(data) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const n = Math.floor(data.byteLength / 2)
  let out = ''
  for (let i = 0; i < n; i++) {
    const c = dv.getUint16(i * 2, true)
    if (c === 13) {
      out += '\n'
      continue
    }
    if (c === 9 || c === 10) {
      out += ' '
      continue
    }
    if (c < 32) {
      if (skipInline(c)) i += 7
      continue
    }
    if (c === 0xfffe || c === 0xffff) continue
    out += String.fromCharCode(c)
  }
  return out
}

function readRecords(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const recs = []
  let pos = 0
  while (pos + 4 <= bytes.length) {
    const h = dv.getUint32(pos, true)
    pos += 4
    const tag = h & 0x3ff
    const level = (h >>> 10) & 0x3ff
    let size = (h >>> 20) & 0xfff
    if (size === 0xfff) {
      if (pos + 4 > bytes.length) break
      size = dv.getUint32(pos, true)
      pos += 4
    }
    if (pos + size > bytes.length) break
    recs.push({ tag, level, data: bytes.subarray(pos, pos + size) })
    pos += size
  }
  return recs
}

function isTblCtrl(data) {
  if (!data || data.length < 4) return false
  // 'tbl ' 가 little-endian 바이트 순서로 저장됨: 20 6c 62 74
  return data[0] === 0x20 && data[1] === 0x6c && data[2] === 0x62 && data[3] === 0x74
}

function u16(data, off) {
  if (!data || data.length < off + 2) return 0
  return data[off] | (data[off + 1] << 8)
}

function streamBytes(entry) {
  const c = entry?.content
  if (!c) return null
  return c instanceof Uint8Array ? c : new Uint8Array(c)
}

function findEntry(cfb, path) {
  const idx = cfb.FullPaths.findIndex((p) => {
    let s = String(p)
    if (s.startsWith('Root Entry/')) s = s.slice('Root Entry/'.length)
    return s === path
  })
  if (idx >= 0 && cfb.FileIndex[idx]?.content) return cfb.FileIndex[idx]
  return null
}

function getSections(cfb) {
  const out = []
  cfb.FullPaths.forEach((p, idx) => {
    const s = String(p)
    const marker = 'BodyText/Section'
    const pos = s.indexOf(marker)
    if (pos >= 0 && cfb.FileIndex[idx]?.content) {
      const no = Number(s.slice(pos + marker.length))
      if (Number.isInteger(no)) out.push({ no, entry: cfb.FileIndex[idx] })
    }
  })
  out.sort((a, b) => a.no - b.no)
  return out
}

function decodeUtf16le(bytes) {
  let s = ''
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const c = bytes[i] | (bytes[i + 1] << 8)
    if (c === 0) continue
    s += String.fromCharCode(c)
  }
  return s
}

function parseSectionTables(bytes, tables, allText) {
  const recs = readRecords(bytes)
  let i = 0
  while (i < recs.length) {
    const r = recs[i]
    if (r.tag === TAG.PARA_TEXT) {
      const t = decodeParaText(r.data).trim()
      if (t) allText.push(...t.split('\n').map((x) => x.trim()).filter(Boolean))
      i++
      continue
    }
    if (r.tag === TAG.CTRL_HEADER && isTblCtrl(r.data)) {
      // 다음 TABLE 레코드 찾기
      let j = i + 1
      while (j < recs.length && recs[j].level > r.level && recs[j].tag !== TAG.TABLE) j++
      if (j < recs.length && recs[j].tag === TAG.TABLE) {
        const rows = u16(recs[j].data, 4)
        const cols = u16(recs[j].data, 6)
        if (rows > 0 && cols > 0 && rows * cols <= 50000) {
          const grid = Array.from({ length: rows }, () => Array(cols).fill(''))
          let k = j + 1
          let cur = null
          let cellSeq = 0
          const finalize = () => {
            if (!cur) return
            const txt = cur.texts.join(' ').replace(/\s+/g, ' ').trim()
            let rr = cur.row
            let cc = cur.col
            if (rr == null || cc == null || rr >= rows || cc >= cols) {
              rr = Math.floor(cellSeq / cols)
              cc = cellSeq % cols
            }
            if (grid[rr] && cc < cols) grid[rr][cc] = txt
            cellSeq++
            cur = null
          }
          while (k < recs.length && recs[k].level > r.level) {
            const q = recs[k]
            if (q.tag === TAG.LIST_HEADER && q.level === recs[j].level) {
              finalize()
              let row = null
              let col = null
              if (q.data.length >= 16) {
                col = u16(q.data, 8)
                row = u16(q.data, 10)
              }
              cur = { row, col, texts: [] }
            } else if (q.tag === TAG.PARA_TEXT && cur && q.level > recs[j].level) {
              const t = decodeParaText(q.data).replace(/\n/g, ' ').trim()
              if (t) cur.texts.push(t)
            }
            k++
          }
          finalize()
          const outRows = grid
            .map((row) => row.map((c) => String(c ?? '').trim()))
            .filter((row) => row.some((c) => c !== ''))
          if (outRows.length) tables.push(outRows)
          i = k
          continue
        }
      }
    }
    i++
  }
}

/** HWP5 파일(File/Blob/ArrayBuffer) → grid */
export async function readHwpFile(file) {
  const buf = file instanceof ArrayBuffer ? new Uint8Array(file) : new Uint8Array(await file.arrayBuffer())
  const title = String(file.name || '한글 견적서').replace(/\.[^.]+$/, '')
  let cfb
  try {
    cfb = CFB.read(buf, { type: 'array' })
  } catch {
    throw new Error('한글(HWP) 파일을 열지 못했습니다. 손상되지 않은 .hwp 파일인지 확인해 주세요.')
  }
  const fh = findEntry(cfb, 'FileHeader')
  const sig = fh ? BufferLikeToString(streamBytes(fh)?.slice(0, 17)) : ''
  if (!fh || !sig.startsWith('HWP Document File')) {
    throw new Error('올바른 한글(HWP 5.0) 문서가 아닙니다.')
  }
  const flags = streamBytes(fh)[36] || 0
  const compressed = (flags & 1) === 1

  // PrvText(미리보기 UTF-16LE)는 fallback·원문 표시용
  let prvText = ''
  const prv = findEntry(cfb, 'PrvText')
  if (prv) {
    try {
      prvText = decodeUtf16le(streamBytes(prv)).replace(/\r/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    } catch {}
  }

  const tables = []
  const allText = []
  const sections = getSections(cfb)
  for (const sec of sections) {
    try {
      let bytes = streamBytes(sec.entry)
      if (compressed) {
        try {
          bytes = inflateSync(bytes)
        } catch {
          bytes = unzlibSync(bytes)
        }
      }
      parseSectionTables(bytes, tables, allText)
    } catch (e) {
      // 한 섹션 실패해도 다음 섹션/PrvText로 계속
      console.warn('HWP section parse failed', e)
    }
  }

  let best = null
  let bestScore = -1
  for (const t of tables) {
    const score = headerScoreOf(t.slice(0, 3).flat()) * 1000 + t.length * t[0].length
    if (score > bestScore) {
      bestScore = score
      best = t
    }
  }

  const rawText = (prvText || allText.join('\n')).trim()

  if (best) {
    const grid = gridToImport(best, title, `${file.name} · HWP 표`)
    grid.rawText = rawText
    const warnings = []
    if (grid.rows.length < 1) warnings.push('표 셀 일부를 읽지 못했을 수 있습니다.')
    grid.warnings = warnings
    return grid
  }

  // 표를 못 찾음 → PrvText 원문 줄을 표로 변환 (사용자가 모달에서 정리)
  if (rawText) {
    const rows = parseDelimited(rawText)
    const grid = gridToImport(rows, title, `${file.name} · HWP 텍스트`)
    grid.rawText = rawText
    grid.warnings = ['표 구조를 추출하지 못해 문서 원문 텍스트를 줄 단위로 표시했습니다. 아래에서 직접 수정해 주세요.']
    return grid
  }

  throw new Error('한글(HWP) 문서에서 표나 텍스트를 찾지 못했습니다. 다른 형식(PDF·이미지)으로 저장해 올려 주세요.')
}

function BufferLikeToString(u8) {
  if (!u8) return ''
  let s = ''
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i])
  return s
}
