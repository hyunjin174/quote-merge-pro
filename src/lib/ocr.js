// 이미지·스캔 PDF OCR (tesseract.js, kor+eng) 및 이미지 전처리
import { createWorker, PSM } from 'tesseract.js'
import { buildGridFromOcrLines } from './rowBuilder.js'
import { gridToImport } from './parseTable.js'

let workerPromise = null
let progressSink = null

function assetUrl(path) {
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/'
  const joined = `${base}${path}`.replace(/([^:]\/)\/{2,}/g, '$1')
  if (typeof window === 'undefined' || !window.location) return joined
  return new URL(joined, window.location.origin).href
}

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      // 단독 실행 HTML(file://)에서는 내장 자산을 쓸 수 없어 CDN 기본 경로로 폴백한다
      const standalone =
        (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SINGLEFILE === '1') ||
        (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')
      const options = {
        logger: (m) => {
          if (progressSink) progressSink(m)
        }
      }
      if (!standalone) {
        options.workerPath = assetUrl('tesseract/worker.min.js')
        options.corePath = assetUrl('tesseract')
        options.langPath = assetUrl('tessdata')
      }
      const worker = await createWorker(['kor', 'eng'], 1, options)
      await worker.setParameters({
        preserve_interword_spaces: '1',
        tessedit_pageseg_mode: String(PSM.SINGLE_COLUMN)
      })
      return worker
    })()
    workerPromise.catch(() => {
      workerPromise = null
    })
  }
  return workerPromise
}

/** tesseract 진행 로그 → 화면 표시용 {pct, label} */
function mapProgress(m, offset = 0, span = 1) {
  const status = String(m?.status || '')
  const p = Math.max(0, Math.min(1, Number(m?.progress) || 0))
  let label = '문자인식 준비 중…'
  let local = p * 0.15
  if (status.includes('loading tesseract core')) {
    label = 'OCR 엔진 불러오는 중…'
    local = p * 0.08
  } else if (status.includes('initializing tesseract')) {
    label = 'OCR 엔진 초기화 중…'
    local = 0.08 + p * 0.04
  } else if (status.includes('loading language')) {
    label = '한국어·영어 인식 데이터 불러오는 중…'
    local = 0.12 + p * 0.1
  } else if (status.includes('initializing api')) {
    label = '문자인식 준비 중…'
    local = 0.22 + p * 0.03
  } else if (status.includes('recognizing text')) {
    label = '문자인식 중…'
    local = 0.25 + p * 0.75
  }
  return { pct: Math.round((offset + local * span) * 100), label }
}

/**
 * OCR 전에 표 테두리(긴 직선)를 지우고 흑백 대비를 높인 캔버스를 만든다.
 * 격자선이 있으면 Tesseract가 표를 그림으로 오인하거나 글자를 잘못 읽는 문제를 줄인다.
 */
export function preprocessForOcr(source) {
  const sw = source.naturalWidth || source.videoWidth || source.width
  const sh = source.naturalHeight || source.videoHeight || source.height
  let scale = 1
  const maxDim = Math.max(sw, sh)
  if (maxDim > 2400) scale = 2200 / maxDim
  else if (sw < 1000) scale = Math.min(2, 1400 / sw)
  const w = Math.max(1, Math.round(sw * scale))
  const h = Math.max(1, Math.round(sh * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(source, 0, 0, w, h)

  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  const ink = new Uint8Array(w * h)
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
    ink[j] = lum < 170 ? 1 : 0
  }
  const lineMask = new Uint8Array(w * h)
  const hMin = Math.max(60, Math.round(w * 0.06))
  const vMin = Math.max(60, Math.round(h * 0.025))
  const gapMax = 2

  // 가로 직선
  for (let y = 0; y < h; y++) {
    const rowOff = y * w
    let start = -1
    let gap = 0
    for (let x = 0; x < w; x++) {
      if (ink[rowOff + x]) {
        if (start < 0) start = x
        gap = 0
      } else if (start >= 0) {
        gap++
        if (gap > gapMax) {
          if (x - gap - start + 1 >= hMin) {
            for (let k = start; k <= x - gap; k++) lineMask[rowOff + k] = 1
          }
          start = -1
          gap = 0
        }
      }
    }
    if (start >= 0 && w - start >= hMin) {
      for (let k = start; k < w; k++) if (ink[rowOff + k]) lineMask[rowOff + k] = 1
    }
  }
  // 세로 직선
  for (let x = 0; x < w; x++) {
    let start = -1
    let gap = 0
    for (let y = 0; y < h; y++) {
      if (ink[y * w + x]) {
        if (start < 0) start = y
        gap = 0
      } else if (start >= 0) {
        gap++
        if (gap > gapMax) {
          if (y - gap - start + 1 >= vMin) {
            for (let k = start; k <= y - gap; k++) lineMask[k * w + x] = 1
          }
          start = -1
          gap = 0
        }
      }
    }
    if (start >= 0 && h - start >= vMin) {
      for (let k = start; k < h; k++) if (ink[k * w + x]) lineMask[k * w + x] = 1
    }
  }

  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const isInk = ink[j] && !lineMask[j]
    const v = isInk ? 0 : 255
    px[i] = v
    px[i + 1] = v
    px[i + 2] = v
    px[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

function extractLinesFromBlocks(blocks) {
  const lines = []
  for (const b of blocks || []) {
    for (const p of b.paragraphs || []) {
      for (const l of p.lines || []) {
        const words = (l.words || [])
          .filter((wd) => wd.text && wd.text.trim())
          .map((wd) => ({
            text: wd.text,
            x0: wd.bbox.x0,
            x1: wd.bbox.x1,
            y0: wd.bbox.y0,
            y1: wd.bbox.y1
          }))
        if (words.length) lines.push({ words, text: String(l.text || '').trim() })
      }
    }
  }
  return lines
}

async function recognizeCanvas(canvas, onPhase) {
  progressSink = (m) => onPhase && onPhase(m)
  try {
    const worker = await getWorker()
    const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true })
    return data
  } finally {
    progressSink = null
  }
}

/** HTMLCanvasElement[] → OCR 표 grid (여러 쪽이면 헤더는 첫 쪽 기준으로 합침) */
export async function ocrCanvasesToGrid(canvases, { onProgress, sourceLabel, title, previewUrl, startOffset = 0, span = 1 } = {}) {
  const pages = Math.max(1, canvases.length)
  const allLines = []
  const perPage = []
  let rawTextAll = ''
  for (let i = 0; i < canvases.length; i++) {
    const data = await recognizeCanvas(canvases[i], (m) => {
      if (!onProgress) return
      const local = mapProgress(m, startOffset + (i / pages) * span, span / pages)
      onProgress(local)
    })
    if (i === 0 && previewUrl) previewUrl(canvases[i].toDataURL('image/jpeg', 0.82))
    const lines = extractLinesFromBlocks(data.blocks)
    perPage.push(lines)
    allLines.push(...lines)
    rawTextAll += (data.text || '') + '\n'
    if (onProgress) {
      const done = startOffset + ((i + 1) / pages) * span
      onProgress({ pct: Math.round(done * 100), label: `문자인식 완료 (${i + 1}/${pages}쪽)` })
    }
  }

  let combinedRows = []
  let headerTexts = []
  if (perPage.length === 1) {
    const res = buildGridFromOcrLines(perPage[0])
    combinedRows = res.rows
    headerTexts = res.headerTexts
  } else {
    perPage.forEach((lines, i) => {
      const res = buildGridFromOcrLines(lines)
      if (i === 0) {
        combinedRows.push(...res.rows)
        headerTexts = res.headerTexts
      } else if (res.headerFound) {
        // 2쪽 이후 반복된 헤더 줄은 제외
        combinedRows.push(...res.rows.slice(1))
      } else {
        combinedRows.push(...res.rows)
      }
    })
  }
  if (!combinedRows.length) return { grid: null, rawText: rawTextAll }

  const grid = gridToImport(combinedRows, title, sourceLabel)
  grid.rawText = rawTextAll.trim()
  grid.warnings = headerTexts.length
    ? []
    : ['표 헤더(품명·수량·단가 등)를 자동으로 찾지 못했습니다. 아래 컬럼 매핑을 확인해 주세요.']
  return { grid, rawText: rawTextAll }
}

/** 이미지 파일 1장 → OCR grid */
export async function readImageFile(file, { onProgress } = {}) {
  if (onProgress) onProgress({ pct: 3, label: '이미지 불러오는 중…' })
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image()
      im.onload = () => resolve(im)
      im.onerror = () => reject(new Error('이미지를 열 수 없습니다.'))
      im.src = url
    })

    // 원본 미리보기 (가로 최대 900px JPEG dataURL)
    const pw = Math.min(900, img.naturalWidth)
    const ph = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * pw))
    const prev = document.createElement('canvas')
    prev.width = pw
    prev.height = ph
    prev.getContext('2d').drawImage(img, 0, 0, pw, ph)
    const preview = prev.toDataURL('image/jpeg', 0.85)

    if (onProgress) onProgress({ pct: 8, label: '표 테두리 정리·이미지 보정 중…' })
    // 다음 프레임에 양보해 진행률 표시가 먼저 그려지게 한다
    await new Promise((r) => setTimeout(r, 30))
    const canvas = preprocessForOcr(img)

    const { grid } = await ocrCanvasesToGrid([canvas], {
      onProgress,
      sourceLabel: `${file.name} · 이미지 OCR`,
      title: String(file.name).replace(/\.[^.]+$/, ''),
      previewUrl: () => {},
      startOffset: 0.1,
      span: 0.9
    })
    if (grid) grid.previewUrl = preview
    return grid
  } finally {
    URL.revokeObjectURL(url)
  }
}
