import { computeQuote, roundTo } from '../src/lib/quote.js'
import { sampleVendors } from '../src/lib/sample.js'
import { parseDelimited, gridToImport, mapRowsToItems, isSummaryRow } from '../src/lib/parseTable.js'
import { koreanMoney, won, num, addDays } from '../src/lib/format.js'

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

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
