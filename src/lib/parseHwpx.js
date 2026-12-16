// HWPX(한글 OOXML) 견적서 파싱: ZIP 내부 Contents/section*.xml의 <hp:tbl> 표를 정확히 추출
import JSZip from 'jszip'
import { gridToImport, parseDelimited } from './parseTable.js'
import { headerScoreOf } from './rowBuilder.js'

function childByLocal(el, name) {
  for (const c of el.childNodes || []) {
    if (c.nodeType === 1 && c.localName === name) return c
  }
  return null
}

function closestAncestor(el, localName) {
  let p = el.parentNode
  while (p) {
    if (p.nodeType === 1 && p.localName === localName) return p
    p = p.parentNode
  }
  return null
}

function textOfTc(tc) {
  const paras = Array.from(tc.getElementsByTagNameNS('*', 'p')).filter((p) => {
    const t = closestAncestor(p, 'tc')
    return t === tc
  })
  const parts = []
  for (const p of paras) {
    const ts = Array.from(p.getElementsByTagNameNS('*', 't')).filter((t) => closestAncestor(t, 'tc') === tc)
    // <hp:t> 사이에 <hp:lineBreak/> 등이 있으면 공백 처리
    let s = ''
    for (const t of ts) s += t.textContent || ''
    if (s.trim()) parts.push(s.replace(/\s+/g, ' ').trim())
  }
  if (parts.length) return parts.join(' ')
  // <hp:t> 없이 바로 텍스트가 있는 경우
  return (tc.textContent || '').replace(/\s+/g, ' ').trim()
}

function extractTable(tbl) {
  const trs = Array.from(tbl.getElementsByTagNameNS('*', 'tr')).filter((tr) => closestAncestor(tr, 'tbl') === tbl)
  if (!trs.length) return null
  const grid = []
  let maxCol = 0
  let seqRow = 0
  let seqCol = 0
  for (const tr of trs) {
    const tcs = Array.from(tr.getElementsByTagNameNS('*', 'tc')).filter((tc) => {
      let p = tc.parentNode
      while (p && p.nodeType === 1 && p.localName !== 'tr' && p.localName !== 'tbl') p = p.parentNode
      return p === tr
    })
    seqCol = 0
    for (const tc of tcs) {
      const addr = childByLocal(tc, 'cellAddr')
      const span = childByLocal(tc, 'cellSpan')
      const r = addr && addr.getAttribute('rowAddr') != null ? Number(addr.getAttribute('rowAddr')) : seqRow
      const c = addr && addr.getAttribute('colAddr') != null ? Number(addr.getAttribute('colAddr')) : seqCol
      const colSpan = Math.max(1, Number(span?.getAttribute('colSpan') || 1) || 1)
      const rowSpan = Math.max(1, Number(span?.getAttribute('rowSpan') || 1) || 1)
      if (!grid[r]) grid[r] = []
      grid[r][c] = textOfTc(tc)
      // 병합 셀: 나머지 칸도 같은 셀의 일부로 비워 둔다(행 길이 유지)
      for (let rr = r; rr < r + rowSpan; rr++) {
        if (!grid[rr]) grid[rr] = []
        for (let cc = c; cc < c + colSpan; cc++) {
          if (grid[rr][cc] == null) grid[rr][cc] = rr === r && cc === c ? grid[r][c] : ''
        }
      }
      maxCol = Math.max(maxCol, c + colSpan)
      seqCol = c + colSpan
    }
    seqRow = Math.max(seqRow + 1, grid.length)
  }
  const rows = []
  for (let r = 0; r < grid.length; r++) {
    if (!grid[r]) continue
    const row = Array.from({ length: maxCol }, (_, j) => String(grid[r][j] ?? '').trim())
    if (row.some((x) => x !== '')) rows.push(row)
  }
  return rows.length ? rows : null
}

function extractSectionText(doc) {
  const paras = Array.from(doc.getElementsByTagNameNS('*', 'p'))
  const lines = []
  for (const p of paras) {
    // 표 셀 안의 문단은 표에서 따로 처리하므로 최상위 문단만 (표에 속하지 않은 p)
    if (closestAncestor(p, 'tc')) continue
    const ts = Array.from(p.getElementsByTagNameNS('*', 't')).filter((t) => !closestAncestor(t, 'tc'))
    const s = ts
      .map((t) => t.textContent || '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim()
    if (s) lines.push(s)
  }
  return lines
}

/** HWPX 파일(File/Blob/ArrayBuffer) → grid */
export async function readHwpxFile(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const sectionNames = Object.keys(zip.files)
    .filter((n) => /^Contents\/section\d+\.xml$/i.test(n))
    .sort((a, b) => {
      const na = Number(a.match(/(\d+)\.xml$/i)?.[1] || 0)
      const nb = Number(b.match(/(\d+)\.xml$/i)?.[1] || 0)
      return na - nb
    })
  if (!sectionNames.length) {
    throw new Error('한글(HWPX) 문서 구조를 찾지 못했습니다. 올바른 .hwpx 파일인지 확인해 주세요.')
  }

  const title = String(file.name || '한글 견적서').replace(/\.[^.]+$/, '')
  const parser = new DOMParser()
  const tables = []
  const textLines = []

  for (const name of sectionNames) {
    const xml = await zip.file(name).async('string')
    const doc = parser.parseFromString(xml, 'application/xml')
    if (doc.getElementsByTagName('parsererror').length) continue
    textLines.push(...extractSectionText(doc))
    const tbls = Array.from(doc.getElementsByTagNameNS('*', 'tbl')).filter((tbl) => !closestAncestor(tbl, 'tbl'))
    for (const tbl of tbls) {
      const rows = extractTable(tbl)
      if (rows && rows.length) tables.push(rows)
    }
  }

  // 헤더 키워드가 가장 많이 맞는 표(없으면 가장 큰 표) 선택
  let best = null
  let bestScore = -1
  for (const t of tables) {
    const score = headerScoreOf(t.slice(0, 3).flat()) * 1000 + t.length * t[0].length
    if (score > bestScore) {
      bestScore = score
      best = t
    }
  }

  const rawText = textLines.join('\n') + (best ? '\n' + best.map((r) => r.join('\t')).join('\n') : '')

  if (best) {
    const grid = gridToImport(best, title, `${file.name} · HWPX 표`)
    grid.rawText = rawText.trim()
    return grid
  }

  // 표가 없으면 본문 텍스트 줄을 줄 단위 표로 변환
  const lineRows = parseDelimited(textLines.join('\n'))
  const grid = gridToImport(lineRows, title, `${file.name} · HWPX 텍스트`)
  grid.rawText = rawText.trim()
  grid.warnings = ['표 구조를 찾지 못해 본문 텍스트를 줄 단위로 추출했습니다. 아래에서 직접 수정해 주세요.']
  return grid
}
