// 엑셀·CSV·붙여넣기 표 → 품목 행 변환 (자동 컬럼 매핑)
import * as XLSX from 'xlsx'
import { num, uid } from './format'

export const FIELDS = [
  { key: 'name', label: '품명', required: true, keywords: ['품명', '품목', '품목명', '항목', '공종', '명칭', '내역', 'item', 'description', 'name', '품'] },
  { key: 'spec', label: '규격', keywords: ['규격', '사양', '형식', 'spec', 'size', '규격사양'] },
  { key: 'unit', label: '단위', keywords: ['단위', 'unit'] },
  { key: 'qty', label: '수량', keywords: ['수량', 'qty', 'quantity', '개수', '중량'] },
  { key: 'price', label: '단가', keywords: ['단가', 'unitprice', 'unit price', 'price', '단가원', '시장단가'] },
  { key: 'amount', label: '금액', keywords: ['공급가액', '금액', '합계', '총액', 'amount', 'supply', '판매가'] },
  { key: 'note', label: '비고', keywords: ['비고', '참고', 'remark', 'note', '비고란', '특기'] }
]

const SUMMARY_WORDS = [
  '합계',
  '소계',
  '총계',
  '총액',
  '부가세',
  'vat',
  'subtotal',
  'total',
  '총견적금액',
  '견적금액',
  '총금액',
  '최종금액',
  '최종견적가',
  '합계금액',
  '공급가합계',
  '부가가치세'
]

function norm(v) {
  return String(v ?? '')
    .replace(/\s+/g, '')
    .replace(/[()[\]{}]/g, '')
    .toLowerCase()
}

export function matchField(header) {
  const h = norm(header)
  if (!h) return null
  for (const f of FIELDS) {
    for (const k of f.keywords) {
      if (h === norm(k)) return f.key
    }
  }
  for (const f of FIELDS) {
    for (const k of f.keywords) {
      const nk = norm(k)
      if (nk.length >= 2 && h.includes(nk)) return f.key
    }
  }
  return null
}

function headerScore(row) {
  const set = new Set()
  ;(row || []).forEach((c) => {
    const f = matchField(c)
    if (f) set.add(f)
  })
  return set.size
}

export function decodeKorean(buf) {
  const bytes = new Uint8Array(buf)
  try {
    const txt = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return txt.replace(/^\uFEFF/, '')
  } catch {
    try {
      return new TextDecoder('euc-kr').decode(bytes)
    } catch {
      return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
    }
  }
}

export function parseDelimited(text) {
  const lines = String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '')
  if (!lines.length) return []

  let delim = '\t'
  const sample = lines.slice(0, 6).join('\n')
  const tabs = (sample.match(/\t/g) || []).length
  const commas = (sample.match(/,/g) || []).length
  const pipes = (sample.match(/\|/g) || []).length
  if (tabs === 0 && commas === 0 && pipes === 0) {
    const multiSpace = lines.some((l) => /\S {2,}\S/.test(l))
    delim = multiSpace ? 'multi' : 'none'
  } else if (tabs >= commas && tabs >= pipes) delim = '\t'
  else if (commas >= pipes) delim = ','
  else delim = '|'

  if (delim === 'none') return lines.map((l) => [l])
  if (delim === 'multi') return lines.map((l) => l.trim().split(/\s{2,}/))

  // 따옴표 처리
  return lines.map((line) => {
    const cells = []
    let cur = ''
    let quoted = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (quoted) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            cur += '"'
            i++
          } else quoted = false
        } else cur += ch
      } else if (ch === '"') quoted = true
      else if (ch === delim) {
        cells.push(cur)
        cur = ''
      } else cur += ch
    }
    cells.push(cur)
    return cells.map((c) => c.trim())
  })
}

function isEmptyRow(row) {
  return !row || row.every((c) => String(c ?? '').trim() === '')
}

function defaultMapping(grid, headerIndex) {
  const mapping = {}
  if (headerIndex >= 0) {
    const used = new Set()
    const header = grid[headerIndex]
    header.forEach((h, j) => {
      const f = matchField(h)
      if (f && !used.has(f) && !(f in mapping)) {
        mapping[f] = j
        used.add(f)
      }
    })
  }
  if (mapping.name == null) {
    // 헤더가 없거나 인식 실패 → 위치 기준 추정
    const width = Math.max(...grid.map((r) => r.length))
    if (width >= 5) {
      mapping.name = 0
      mapping.spec = 1
      mapping.unit = 2
      mapping.qty = 3
      mapping.price = 4
      if (width >= 7) mapping.note = width - 1
    } else {
      mapping.name = 0
      if (width > 1) mapping.qty = 1
      if (width > 2) mapping.price = 2
    }
  }
  return mapping
}

export function gridToImport(grid, title, sourceLabel) {
  const clean = (grid || []).filter((r) => Array.isArray(r))
  const scanLimit = Math.min(clean.length, 15)
  let headerIndex = -1
  let best = 1
  for (let i = 0; i < scanLimit; i++) {
    const score = headerScore(clean[i])
    if (score > best) {
      best = score
      headerIndex = i
    }
  }
  if (headerIndex >= 0 && best < 2) headerIndex = -1

  const width = Math.max(1, ...clean.map((r) => (r ? r.length : 0)))
  const headers =
    headerIndex >= 0
      ? Array.from({ length: width }, (_, j) => String(clean[headerIndex][j] ?? '').trim() || `열 ${j + 1}`)
      : Array.from({ length: width }, (_, j) => `열 ${j + 1}`)

  const bodyStart = headerIndex >= 0 ? headerIndex + 1 : 0
  const rows = clean
    .slice(bodyStart)
    .filter((r) => !isEmptyRow(r))
    .map((r) => Array.from({ length: width }, (_, j) => r[j] ?? ''))

  return {
    title,
    sourceLabel,
    headers,
    rows,
    mapping: defaultMapping(clean, headerIndex),
    headerIndex
  }
}

export async function readSpreadsheet(file) {
  const name = String(file.name || 'file').toLowerCase()
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const buf = await file.arrayBuffer()
    const grid = parseDelimited(decodeKorean(buf))
    return gridToImport(grid, stripExt(file.name), `${file.name} · CSV`)
  }
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const sheetName = wb.SheetNames.find((n) => {
    const ws = wb.Sheets[n]
    return ws && ws['!ref'] && ws['!ref'] !== 'A1'
  }) || wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false })
  return gridToImport(grid, stripExt(file.name), `${file.name} · ${sheetName}`)
}

function stripExt(n) {
  return String(n).replace(/\.[^.]+$/, '')
}

export function isSummaryRow(row, mapping) {
  const nameRaw = (mapping.name != null ? String(row[mapping.name] ?? '') : '').trim()
  const nameCell = nameRaw.replace(/\s+/g, '').toLowerCase()
  const joined = row.map((c) => String(c ?? '')).join(' ').replace(/\s+/g, '').toLowerCase()
  const nameIsSummary = SUMMARY_WORDS.some((w) => nameCell.startsWith(w))
  const rowHasSummaryWord = SUMMARY_WORDS.some((w) => joined.includes(w))
  // 품명 칸이 합계·부가세로 시작하거나, 품명 없이 합계 문구만 있는 행은 제외
  if (nameIsSummary) return true
  if (!nameCell && rowHasSummaryWord) return true
  // 안내문(※ …) 행은 품목이 아님
  if (/^[※＊*]/.test(nameRaw)) return true
  return false
}

export function mapRowsToItems(rows, mapping) {
  const out = []
  ;(rows || []).forEach((row) => {
    if (isEmptyRow(row)) return
    if (isSummaryRow(row, mapping)) return
    const g = (k) => (mapping[k] != null ? row[mapping[k]] : '')
    const name = String(g('name') ?? '').trim()
    const spec = String(g('spec') ?? '').trim()
    const unit = String(g('unit') ?? '').trim()
    let qty = num(g('qty'))
    let price = num(g('price'))
    const amount = num(g('amount'))
    if (!price && amount) {
      price = qty ? amount / qty : amount
    }
    if (!qty && (price || amount)) qty = 1
    if (!name && !price && !amount) return
    out.push({
      id: uid('r'),
      name: name || '품명 미지정',
      spec,
      unit,
      qty,
      price: Math.round(price * 100) / 100,
      note: String(g('note') ?? '').trim(),
      marginMode: 'inherit',
      marginValue: 0
    })
  })
  return out
}

export const fieldLabel = (key) => (FIELDS.find((f) => f.key === key) || {}).label || key
