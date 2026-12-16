// PDF 견적서 파싱: 텍스트 레이어 좌표 기반 표 복원 + 스캔 PDF는 페이지 렌더 후 OCR
import * as pdfjsLib from 'pdfjs-dist'
import PdfJsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&inline'
import { groupPdfItemsToLines, buildGridFromCellLines } from './rowBuilder.js'
import { gridToImport } from './parseTable.js'
import { preprocessForOcr, ocrCanvasesToGrid } from './ocr.js'

// worker를 번들에 인라인해 단독 실행 HTML에서도 PDF 파싱이 되게 한다
if (!pdfjsLib.GlobalWorkerOptions.workerPort) {
  pdfjsLib.GlobalWorkerOptions.workerPort = new PdfJsWorker()
}

function baseUrl(path) {
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/'
  const joined = `${base}${path}`.replace(/([^:]\/)\/{2,}/g, '$1')
  if (typeof window === 'undefined' || !window.location) return joined
  return new URL(joined, window.location.origin).href
}

/**
 * PDF 파일 → 견적 표 grid.
 * 텍스트가 거의 없는 스캔 PDF는 자동으로 각 페이지를 캔버스로 렌더링해 이미지 OCR(tesseract)로 넘긴다.
 */
export async function readPdfFile(file, { onProgress } = {}) {
  const buf = await file.arrayBuffer()
  if (onProgress) onProgress({ pct: 4, label: 'PDF 문서 여는 중…' })
  let pdf
  try {
    pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(buf),
      cMapUrl: baseUrl('pdfjs/cmaps/'),
      cMapPacked: true,
      standardFontDataUrl: baseUrl('pdfjs/standard_fonts/'),
      useSystemFonts: true
    }).promise
  } catch (e) {
    const msg = String(e?.message || e)
    if (/password/i.test(msg)) throw new Error('암호가 걸린 PDF입니다. 암호를 해제한 파일로 올려 주세요.')
    throw new Error('PDF를 읽지 못했습니다. 손상되지 않은 PDF 파일인지 확인해 주세요.')
  }

  const numPages = pdf.numPages
  const title = String(file.name).replace(/\.[^.]+$/, '')
  const pageLines = []
  let rawTextAll = ''
  let charCount = 0

  for (let p = 1; p <= numPages; p++) {
    if (onProgress) {
      onProgress({ pct: Math.min(60, 6 + Math.round((p / numPages) * 54)), label: `PDF 텍스트 추출 중… (${p}/${numPages}쪽)` })
    }
    const page = await pdf.getPage(p)
    const tc = await page.getTextContent()
    for (const it of tc.items) {
      if (typeof it.str === 'string') {
        rawTextAll += it.str + ' '
        charCount += it.str.replace(/\s/g, '').length
      }
    }
    rawTextAll += '\n'
    const lines = groupPdfItemsToLines(tc.items)
    pageLines.push(lines)
  }

  // 텍스트 레이어가 거의 없으면 스캔 PDF로 판단 → 이미지 OCR
  if (charCount < 25) {
    const scanPages = Math.min(numPages, 5)
    if (onProgress) onProgress({ pct: 8, label: '스캔 PDF 감지 · 페이지 이미지 변환 중…' })
    const canvases = []
    for (let p = 1; p <= scanPages; p++) {
      const page = await pdf.getPage(p)
      const viewport = page.getViewport({ scale: 2.2 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport }).promise
      canvases.push(preprocessForOcr(canvas))
    }
    let preview = ''
    const { grid: ocrGrid } = await ocrCanvasesToGrid(canvases, {
      onProgress,
      sourceLabel: `${file.name} · 스캔 PDF OCR`,
      title,
      previewUrl: (url) => {
        if (!preview) preview = url
      },
      startOffset: 0.1,
      span: 0.9
    })
    if (ocrGrid) {
      ocrGrid.previewUrl = preview
      ocrGrid.warnings = [
        ...(ocrGrid.warnings || []),
        `텍스트 레이어가 없는 스캔 PDF라 이미지 OCR로 인식했습니다${numPages > scanPages ? ` (앞 ${scanPages}쪽)` : ''}.`
      ]
      return ocrGrid
    }
    const failGrid = gridToImport([], title, `${file.name} · 스캔 PDF OCR`)
    failGrid.rawText = rawTextAll.trim()
    failGrid.warnings = ['스캔 PDF에서 글자를 인식하지 못했습니다.']
    return failGrid
  }

  // 페이지별 줄 → 표 행 복원 (헤더 줄 기준 열 배정)
  let rows = []
  if (pageLines.length === 1) {
    rows = buildGridFromCellLines(pageLines[0])
  } else {
    // 쪽마다 헤더가 반복되면 2쪽 이후 헤더/제목 줄은 제외하고 본문만 이어 붙인다
    pageLines.forEach((lines, idx) => {
      const r = buildGridFromCellLines(lines)
      if (idx === 0) rows.push(...r)
      else rows.push(...r.filter((row) => !/^품\s*명$|^품목/.test(String(row[0] || '').trim())))
    })
  }
  if (onProgress) onProgress({ pct: 72, label: '표 구조 정리 중…' })

  const grid = gridToImport(rows, title, `${file.name} · PDF 텍스트 (${numPages}쪽)`)
  grid.rawText = rawTextAll.trim()
  if (!rows.length) {
    grid.warnings = ['PDF에서 표 형태의 텍스트를 찾지 못했습니다. 스캔 PDF라면 이미지로 변환해 올려 주세요.']
  }
  if (onProgress) onProgress({ pct: 100, label: 'PDF 분석 완료' })
  return grid
}
