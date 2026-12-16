// 견적서 파일 형식 판별 → 알맞은 파서로 연결
import { readSpreadsheet } from './parseTable.js'
import { readPdfFile } from './parsePdf.js'
import { readHwpxFile } from './parseHwpx.js'
import { readHwpFile } from './parseHwp.js'
import { readImageFile } from './ocr.js'

export const ACCEPT =
  '.xlsx,.xls,.csv,.txt,.pdf,.png,.jpg,.jpeg,.webp,.hwp,.hwpx,application/pdf,image/png,image/jpeg,image/webp'

export const SUPPORTED_LABEL = '엑셀(.xlsx/.xls/.csv) · PDF · 이미지(.png/.jpg/.webp) · 한글(.hwp/.hwpx)'

export function fileKind(name) {
  const n = String(name || '').toLowerCase()
  if (n.endsWith('.pdf')) return 'pdf'
  if (/\.(png|jpe?g|webp|bmp|gif)$/.test(n)) return 'image'
  if (n.endsWith('.hwpx')) return 'hwpx'
  if (n.endsWith('.hwp')) return 'hwp'
  if (/\.(xlsx|xls|csv|txt)$/.test(n)) return 'sheet'
  return 'unknown'
}

/**
 * 견적서 파일(엑셀·CSV·PDF·이미지·HWP·HWPX)을 읽어 가져오기용 grid로 변환.
 * @param {File} file
 * @param {{onProgress?:(p:{pct:number,label:string})=>void}} opts
 */
export async function readQuoteFile(file, { onProgress } = {}) {
  const kind = fileKind(file.name)
  const report = (pct, label) => onProgress && onProgress({ pct, label })
  report(2, `${file.name} 확인 중…`)

  let grid = null
  if (kind === 'pdf') {
    grid = await readPdfFile(file, { onProgress })
    grid.method = grid.sourceLabel && grid.sourceLabel.includes('OCR') ? 'pdf-ocr' : 'pdf-text'
  } else if (kind === 'image') {
    grid = await readImageFile(file, { onProgress })
    grid.method = 'image-ocr'
  } else if (kind === 'hwpx') {
    report(15, 'HWPX 문서 압축 해제 중…')
    await new Promise((r) => setTimeout(r, 20))
    grid = await readHwpxFile(file)
    grid.method = 'hwpx'
  } else if (kind === 'hwp') {
    report(15, 'HWP 바이너리 문서 분석 중…')
    await new Promise((r) => setTimeout(r, 20))
    grid = await readHwpFile(file)
    grid.method = 'hwp'
  } else if (kind === 'sheet') {
    grid = await readSpreadsheet(file)
    grid.method = 'sheet'
  } else {
    throw new Error(
      '지원하지 않는 파일 형식입니다. 엑셀(.xlsx/.xls/.csv)·PDF·이미지(.png/.jpg/.webp)·한글(.hwp/.hwpx) 파일을 올려 주세요.'
    )
  }
  report(100, '분석 완료')
  return grid
}
