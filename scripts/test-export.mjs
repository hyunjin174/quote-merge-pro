import * as XLSX from 'xlsx'
import { computeQuote } from '../src/lib/quote.js'
import { sampleVendors } from '../src/lib/sample.js'
import { exportCustomerQuote, exportInternalSheet } from '../src/lib/exportXlsx.js'

const computed = computeQuote(sampleVendors(), {
  globalMargin: 15,
  roundingUnit: 1,
  roundingMode: 'floor',
  vatMode: 'exclusive'
})
const company = {
  name: '(주)동준산업',
  bizNo: '123-45-67890',
  ceo: '임현준',
  bizType: '건설업',
  bizItem: '철거·해체',
  address: '충청남도 보령시 주공로 33',
  phone: '010-3341-6321',
  email: 'office@example.co.kr',
  account: '농협 302-0000-0000-00',
  logo: '',
  stamp: ''
}
const doc = {
  customer: '한빛건설(주)',
  site: '보령 ○○아파트 철거·원상복구',
  date: '2026-12-16',
  validDays: 30,
  note: '폐기물 처리비는 실제 반출량 기준 정산',
  payment: '계약금 30% / 잔금 70%',
  quoteNo: 'Q-20261216-01',
  showGroups: true,
  showNotes: true
}

const f1 = exportCustomerQuote(computed, company, doc)
const f2 = exportInternalSheet(computed, company, doc)
console.log('files:', f1, f2)

for (const f of [f1, f2]) {
  const wb = XLSX.readFile(f)
  const ws = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
  console.log(`\n=== ${f} (${wb.SheetNames[0]}) rows=${rows.length} merges=${(ws['!merges'] || []).length}`)
  rows.slice(0, 40).forEach((r, i) => {
    const line = r.map((c) => String(c)).filter((c) => c !== '').join(' | ')
    if (line) console.log(String(i + 1).padStart(2, ' '), line)
  })
}
