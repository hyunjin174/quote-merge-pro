import { computeQuote, roundTo } from '../src/lib/quote.js'
import { sampleVendors } from '../src/lib/sample.js'
import { parseDelimited, gridToImport, mapRowsToItems, isSummaryRow } from '../src/lib/parseTable.js'
import { koreanMoney, won, num, addDays } from '../src/lib/format.js'
import { generateLicenseKey, parseLicenseKey, DEMO_KEY, checksum4 } from '../src/lib/license.js'
import { buildGridFromCellLines, buildGridFromOcrLines, groupPdfItemsToLines } from '../src/lib/rowBuilder.js'

let fails = 0
const ok = (cond, label, extra = '') => {
  if (!cond) {
    fails++
    console.log(`FAIL ${label} ${extra}`)
  } else console.log(`ok   ${label} ${extra}`)
}

// 1) 샘플 원가 합계
const vendors = sampleVendors()
const settings = { globalMargin: 15, roundingUnit: 1, roundingMode: 'floor', vatMode: 'exclusive' }
const r = computeQuote(vendors, settings)
ok(r.totals.cost === 24652000, 'sample cost total', won(r.totals.cost))
ok(r.vendors.length === 3, 'three vendors')
ok(r.totals.supply === 28349800, 'supply @15%', won(r.totals.supply))
ok(r.totals.vat === 2834980, 'vat', won(r.totals.vat))
ok(r.totals.total === 31184780, 'total', won(r.totals.total))
ok(Math.abs(r.totals.marginPct - 15) < 0.001, 'margin pct 15', String(r.totals.marginPct))

// 2) 단수 처리
const r2 = computeQuote(vendors, { ...settings, roundingUnit: 1000, roundingMode: 'floor' })
ok(r2.vendors[0].rows[0].sellUnit === 10000, 'round 9500*1.15=10925 -> 10000', String(r2.vendors[0].rows[0].sellUnit))
const r3 = computeQuote(vendors, { ...settings, roundingUnit: 1000, roundingMode: 'round' })
ok(r3.vendors[0].rows[0].sellUnit === 11000, 'round half 10925 -> 11000', String(r3.vendors[0].rows[0].sellUnit))

// 3) 업체별 정액 마진
const v2 = sampleVendors()
v2[0].marginMode = 'fixed'
v2[0].marginValue = 1000000
const r4 = computeQuote(v2, settings)
ok(Math.abs(r4.vendors[0].totals.supply - 7616000) <= 500, 'vendor fixed +1,000,000 (±500 단수 오차)', won(r4.vendors[0].totals.supply))

// 4) 품목별 개별 마진
const v3 = sampleVendors()
v3[1].rows[0].marginMode = 'percent'
v3[1].rows[0].marginValue = 30
const r5 = computeQuote(v3, settings)
ok(r5.vendors[1].rows[0].sellUnit === Math.floor(78000 * 1.3), 'item margin 30%', String(r5.vendors[1].rows[0].sellUnit))
ok(r5.vendors[1].rows[1].sellUnit === 109250, 'other rows keep 15%', String(r5.vendors[1].rows[1].sellUnit))

// 5) 부가세 포함
const r6 = computeQuote(vendors, { ...settings, vatMode: 'inclusive' })
ok(r6.totals.supply === Math.round(r6.totals.total / 1.1), 'inclusive supply 역산')
ok(r6.totals.total === r6.vendors.reduce((a, v) => a + v.totals.sell, 0), 'inclusive total = line sum')

// 6) 붙여넣기 파싱 (탭)
const tsv = '품명\t규격\t단위\t수량\t단가\t비고\n내부 철거\t벽체\t㎡\t320\t9500\t2층\n폐기물 반출\t5톤\t㎥\t85\t78000\t'
const g1 = gridToImport(parseDelimited(tsv), 'test', 'paste')
ok(g1.headerIndex === 0, 'header detected')
const items1 = mapRowsToItems(g1.rows, g1.mapping)
ok(items1.length === 2, 'two items', String(items1.length))
ok(items1[0].name === '내부 철거' && items1[0].qty === 320 && items1[0].price === 9500, 'first item mapped')
ok(items1[0].note === '2층', 'note mapped')

// 7) 쉼표 CSV + 금액만 있는 경우
const csv = '품목,수량,금액\n철거,10,"1,200,000"\n합계,,1,200,000'
const g2 = gridToImport(parseDelimited(csv), 'test2', 'csv')
const items2 = mapRowsToItems(g2.rows, g2.mapping)
ok(items2.length === 1, 'summary row dropped', JSON.stringify(items2.map((i) => i.name)))
ok(items2[0].price === 120000, 'price from amount/ qty', String(items2[0].price))

// 8) 헤더 없는 표
const noHeader = '철거A\t규격A\t㎡\t10\t5000\n철거B\t규격B\tm\t20\t3000'
const g3 = gridToImport(parseDelimited(noHeader), 'test3', 'paste')
const items3 = mapRowsToItems(g3.rows, g3.mapping)
ok(items3.length === 2 && items3[1].price === 3000, 'no-header positional mapping', JSON.stringify(g3.mapping))

// 9) 한글 금액
ok(koreanMoney(31184780) === '삼천일백일십팔만사천칠백팔십', 'korean money', koreanMoney(31184780))
ok(koreanMoney(1234567) === '일백이십삼만사천오백육십칠', 'korean money 2', koreanMoney(1234567))

// 10) 계산 도우미
ok(num('1,200') === 1200 && num('') === 0 && num('12.5') === 12.5, 'num parse')
ok(roundTo(10925, 100, 'floor') === 10900, 'roundTo 100')
ok(addDays('2026-12-16', 30) === '2027-01-15', 'addDays', addDays('2026-12-16', 30))

// 11) Pro 라이선스 키 (오프라인 체크섬 검증)
ok(/^QMPRO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(DEMO_KEY), 'demo key format', DEMO_KEY)
ok(parseLicenseKey(DEMO_KEY).valid === true, 'demo key valid')
ok(parseLicenseKey(DEMO_KEY.toLowerCase().replace(/-/g, ' ')).valid === true, 'key tolerant of case/spaces')
ok(parseLicenseKey('QMPRO-DEMO-2026-0000').valid === false, 'tampered key invalid')
ok(parseLicenseKey('QMPRO-1234').valid === false, 'short key invalid')
ok(parseLicenseKey('AAAA-0000-0000-0000').valid === false, 'wrong prefix invalid')
const k2 = generateLicenseKey('LIC2026A')
ok(parseLicenseKey(k2).valid && parseLicenseKey(k2).demo === false, 'generated license valid', k2)
ok(checksum4('DEMO2026').length === 4, 'checksum 4 chars')

// 12) 요약·안내문 행 제외 (총 견적금액 / ※ 안내문)
const gs = gridToImport([['품명', '규격', '단위', '수량', '단가', '금액'], ['철거', '벽체', '㎡', '10', '9500', '95000'], ['합계', '', '', '', '', '95000'], ['총 견적금액', '', '', '', '', '104500'], ['※ 현장 확인 후 변동될 수 있습니다', '', '', '', '', '']], 't', 't')
const its = mapRowsToItems(gs.rows, gs.mapping)
ok(its.length === 1 && its[0].name === '철거', 'summary + note rows dropped', JSON.stringify(its.map((i) => i.name)))
ok(isSummaryRow(['총 견적금액', '', '', '', '', '100'], gs.mapping), '총 견적금액 summary')

// 13) PDF 좌표 라인 → 표 복원
const pdfLines = [
  { y: 100, cells: [{ x0: 10, x1: 40, text: '품명' }, { x0: 120, x1: 150, text: '규격' }, { x0: 240, x1: 270, text: '수량' }, { x0: 340, x1: 380, text: '단가' }, { x0: 450, x1: 500, text: '금액' }] },
  { y: 80, cells: [{ x0: 10, x1: 70, text: '내부 철거' }, { x0: 120, x1: 160, text: '벽체' }, { x0: 245, x1: 265, text: '320' }, { x0: 345, x1: 385, text: '9,500' }, { x0: 450, x1: 500, text: '3,040,000' }] },
  { y: 60, cells: [{ x0: 10, x1: 40, text: '합계' }, { x0: 450, x1: 500, text: '3,040,000' }] }
]
const gridPdf = gridToImport(buildGridFromCellLines(pdfLines), 'pdf', 'pdf')
const itemsPdf = mapRowsToItems(gridPdf.rows, gridPdf.mapping)
ok(itemsPdf.length === 1 && itemsPdf[0].name === '내부 철거' && itemsPdf[0].qty === 320 && itemsPdf[0].price === 9500 && itemsPdf[0].amount === undefined && itemsPdf[0].note === '', 'pdf coord rows -> 1 item', JSON.stringify(itemsPdf[0]))

// 14) PDF textContent items 그룹화 (같은 줄/다른 열 분리)
const grouped = groupPdfItemsToLines([
  { str: '품명', transform: [9, 0, 0, 9, 10, 100], width: 20, height: 9 },
  { str: '단가', transform: [9, 0, 0, 9, 200, 100], width: 20, height: 9 },
  { str: '철거', transform: [9, 0, 0, 9, 10, 80], width: 20, height: 9 },
  { str: '9,500', transform: [9, 0, 0, 9, 200, 80], width: 30, height: 9 }
])
ok(grouped.length === 2 && grouped[0].cells.length === 2 && grouped[1].cells[1].text === '9,500', 'groupPdfItemsToLines', JSON.stringify(grouped))

// 15) OCR 단어 bbox → 표 복원
const ocrLines = [
  { words: [ { text: '품명', x0: 10, x1: 40, y0: 100, y1: 120 }, { text: '수량', x0: 200, x1: 230, y0: 100, y1: 120 }, { text: '단가', x0: 300, x1: 330, y0: 100, y1: 120 } ] },
  { words: [ { text: '내부', x0: 10, x1: 35, y0: 130, y1: 150 }, { text: '철거', x0: 40, x1: 65, y0: 130, y1: 150 }, { text: '320', x0: 198, x1: 225, y0: 130, y1: 150 }, { text: '9,500', x0: 295, x1: 335, y0: 130, y1: 150 } ] }
]
const ocrRes = buildGridFromOcrLines(ocrLines)
ok(ocrRes.headerFound === true && ocrRes.headerTexts.join(',') === '품명,수량,단가', 'ocr header found', JSON.stringify(ocrRes.headerTexts))
ok(ocrRes.rows.length === 2 && ocrRes.rows[1][0] === '내부 철거' && ocrRes.rows[1][1] === '320' && ocrRes.rows[1][2] === '9,500', 'ocr rows mapped', JSON.stringify(ocrRes.rows))

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
