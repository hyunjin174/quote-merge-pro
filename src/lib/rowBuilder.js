// 좌표(bbox)가 있는 텍스트 조각 → 표(grid) 행·열 복원
// PDF(pdf.js)와 이미지 OCR(tesseract.js)이 함께 사용한다.
import { matchField } from './parseTable.js'

function normText(v) {
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isJunk(text) {
  const t = normText(text)
  if (!t) return true
  // OCR이 표 테두리를 글자로 잘못 읽은 경우(예: '、', '|', '·') 제거
  if (/^[|｜、,.;:'"`~^_\-=+*(){}\[\]\\/]+$/.test(t)) return true
  return false
}

/**
 * pdf.js textContent.items → 같은 baseline끼리 줄로 묶고, 간격이 큰 곳에서 셀을 나눈다.
 * @param {{str:string, transform:number[], width?:number, height?:number}[]} items
 */
export function groupPdfItemsToLines(items) {
  const norm = []
  for (const it of items || []) {
    if (!it || typeof it.str !== 'string' || it.str.trim() === '') continue
    const tr = it.transform || [1, 0, 0, 1, 0, 0]
    const x0 = tr[4]
    const y = tr[5]
    if (!Number.isFinite(x0) || !Number.isFinite(y)) continue
    const h = Math.max(5, Math.abs(tr[3]) || Math.abs(tr[0]) || it.height || 9)
    norm.push({
      text: it.str,
      x0,
      x1: x0 + (Number.isFinite(it.width) ? it.width : it.str.length * h * 0.5),
      y,
      h
    })
  }
  norm.sort((a, b) => b.y - a.y || a.x0 - b.x0)

  const lines = []
  for (const it of norm) {
    const tol = Math.max(2.5, it.h * 0.45)
    let line = null
    for (const l of lines) {
      if (Math.abs(l.y - it.y) <= Math.max(tol, l.h * 0.45)) {
        line = l
        break
      }
    }
    if (!line) {
      line = { y: it.y, h: it.h, items: [] }
      lines.push(line)
    }
    line.items.push(it)
  }

  const out = []
  for (const line of lines) {
    line.items.sort((a, b) => a.x0 - b.x0)
    const cells = []
    for (const it of line.items) {
      const last = cells[cells.length - 1]
      const gap = last ? it.x0 - last.x1 : Infinity
      const thresh = Math.max(4.5, Math.min(it.h, line.h) * 0.75)
      if (last && gap <= thresh) {
        // 가짜 굵게(같은 글자 겹침) 중복 제거
        if (Math.abs(it.x0 - last.x0) < 0.8 && it.text.trim() === last.text.trim()) continue
        const needsSpace =
          gap > Math.min(last.h, it.h) * 0.18 && !/\s$/.test(last.text) && !/^\s/.test(it.text)
        last.text = `${last.text}${needsSpace ? ' ' : ''}${it.text}`
        last.x1 = Math.max(last.x1, it.x1)
      } else {
        cells.push({ x0: it.x0, x1: it.x1, text: it.text })
      }
    }
    const cleanCells = cells
      .map((c) => ({ ...c, text: normText(c.text) }))
      .filter((c) => c.text !== '')
    if (cleanCells.length) out.push({ y: line.y, cells: cleanCells })
  }
  out.sort((a, b) => b.y - a.y)
  return out
}

export function headerScoreOf(texts) {
  const set = new Set()
  for (const t of texts) {
    const f = matchField(t)
    if (f) set.add(f)
  }
  return set.size
}

function columnBounds(cols) {
  const sorted = cols.slice().sort((a, b) => a.x0 - b.x0)
  const bounds = []
  for (let i = 1; i < sorted.length; i++) {
    bounds.push((sorted[i - 1].x1 + sorted[i].x0) / 2)
  }
  return { sorted, bounds }
}

function assignIndex(cell, bounds) {
  const cx = (cell.x0 + cell.x1) / 2
  let idx = 0
  while (idx < bounds.length && cx > bounds[idx]) idx++
  return idx
}

/**
 * PDF 텍스트 레이어처럼 "한 줄 = 여러 셀(각 셀에 x0·x1)"인 라인들을 표 행으로 복원.
 * 헤더로 보이는 줄(품명/규격/수량 등 키워드 최다)을 기준 열로 삼고, 각 셀의 중심 x로 열을 배정한다.
 * @param {{cells:{x0:number,x1:number,text:string}[]}[]} lines
 * @returns {string[][]}
 */
export function buildGridFromCellLines(lines) {
  const usable = (lines || []).filter((l) => l && l.cells && l.cells.length)
  if (!usable.length) return []

  let anchor = null
  let bestScore = 1
  for (const l of usable.slice(0, 30)) {
    const score = headerScoreOf(l.cells.map((c) => c.text))
    if (score > bestScore) {
      bestScore = score
      anchor = l
    }
  }
  if (!anchor) anchor = usable.reduce((a, l) => (l.cells.length > a.cells.length ? l : a), usable[0])

  const { sorted, bounds } = columnBounds(anchor.cells)
  const width = sorted.length
  const rows = []
  for (const l of usable) {
    const row = Array(width).fill('')
    const cells = l.cells.slice().sort((a, b) => a.x0 - b.x0)
    for (const c of cells) {
      const t = normText(c.text)
      if (!t) continue
      const idx = assignIndex(c, bounds)
      if (row[idx]) {
        if (!row[idx].includes(t)) row[idx] = `${row[idx]} ${t}`
      } else row[idx] = t
    }
    if (row.some((x) => x !== '')) rows.push(row)
  }
  return rows
}

/**
 * OCR 결과(줄마다 단어 bbox) → 표 행. 헤더 줄의 단어 하나하나를 열 머리로 삼는다.
 * @param {{words:{text:string,x0:number,x1:number}[]}[]} lines
 * @returns {{rows:string[][], headerFound:boolean, headerTexts:string[]}}
 */
export function buildGridFromOcrLines(lines) {
  const cleanLines = (lines || [])
    .map((l) => ({
      ...l,
      words: (l.words || [])
        .map((w) => ({
          text: normText(w.text),
          x0: w.x0,
          x1: w.x1,
          y0: w.y0,
          y1: w.y1
        }))
        .filter((w) => w.text && !isJunk(w.text))
    }))
    .filter((l) => l.words.length)

  if (!cleanLines.length) return { rows: [], headerFound: false, headerTexts: [] }

  // 헤더 줄 찾기: 키워드 매칭 수 최다(2개 이상), 동점이면 단어가 많은 줄
  let header = null
  let best = 1
  for (const l of cleanLines.slice(0, 25)) {
    let score = 0
    const seen = new Set()
    for (const w of l.words) {
      const f = matchField(w.text)
      if (f && !seen.has(f)) {
        seen.add(f)
        score++
      }
    }
    if (score > best || (score === best && score >= 2 && header && l.words.length > header.words.length)) {
      best = score
      header = l
    }
  }

  if (!header) {
    // 헤더를 못 찾으면 단어가 가장 많은 줄을 기준 열로 추정
    header = cleanLines.reduce((a, l) => (l.words.length > a.words.length ? l : a), cleanLines[0])
    const cols = header.words.slice().sort((a, b) => a.x0 - b.x0)
    const { bounds } = columnBounds(cols)
    const rows = cleanLines.map((l) => {
      const row = Array(cols.length).fill('')
      for (const w of l.words.slice().sort((a, b) => a.x0 - b.x0)) {
        const idx = assignIndex(w, bounds)
        row[idx] = row[idx] ? `${row[idx]} ${w.text}` : w.text
      }
      return row
    })
    return { rows, headerFound: false, headerTexts: [] }
  }

  // 헤더 단어 중 실제 필드로 인식되는 단어만 열로 사용 (노이즈 열 방지)
  let headerWords = header.words.slice().sort((a, b) => a.x0 - b.x0)
  const fieldWords = headerWords.filter((w) => matchField(w.text))
  if (fieldWords.length >= 2) headerWords = fieldWords

  const { bounds } = columnBounds(headerWords)
  const width = headerWords.length
  const headerTexts = headerWords.map((w) => w.text)
  const rows = [headerTexts]

  const headerBottom = Math.min(...header.words.map((w) => w.y1 ?? 0))
  const flatLines = cleanLines
    .filter((l) => l !== header)
    .map((l) => {
      const y =
        l.words.reduce((s, w) => s + ((w.y0 ?? 0) + (w.y1 ?? 0)) / 2, 0) / l.words.length
      return { ...l, y }
    })
    .sort((a, b) => a.y - b.y)

  for (const l of flatLines) {
    if (headerBottom && l.y <= headerBottom) continue // 헤더 위(제목·공급자 정보 등)는 표가 아님
    const row = Array(width).fill('')
    for (const w of l.words.slice().sort((a, b) => a.x0 - b.x0)) {
      const idx = assignIndex(w, bounds)
      row[idx] = row[idx] ? `${row[idx]} ${w.text}` : w.text
    }
    if (row.some((x) => x !== '')) rows.push(row)
  }
  return { rows, headerFound: true, headerTexts }
}
