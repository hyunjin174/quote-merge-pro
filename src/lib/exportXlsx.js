// 엑셀 내보내기: 고객 제출용 견적서 / 내부용 원가·마진 대조표
import * as XLSX from 'xlsx'
import { dateDot, addDays, pct } from './format'

const WON = '#,##0'
const QTY = '#,##0.##'

function buildSheet(aoa, cols, merges) {
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = cols.map((w) => ({ wch: w }))
  if (merges && merges.length) ws['!merges'] = merges
  const range = XLSX.utils.decode_range(ws['!ref'])
  for (let R = range.s.r; R <= range.e.r; R++) {
    for (let C = range.s.c; C <= range.e.c; C++) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })]
      if (!cell) continue
      if (cell.t === 'n') cell.z = Number.isInteger(cell.v) ? WON : QTY
    }
  }
  return ws
}

function marginSummary(settings) {
  const unitLabel = { 1: '원', 10: '십원', 100: '백원', 1000: '천원' }[Number(settings.roundingUnit)] || '원'
  const rmode = settings.roundingMode === 'round' ? '반올림' : '절사'
  const vat = settings.vatMode === 'inclusive' ? '부가세 포함' : '부가세 별도'
  return `전체 마진 ${pct(settings.globalMargin)}% · 단수 ${unitLabel} ${rmode} · ${vat}`
}

export function exportCustomerQuote(computed, company, doc) {
  const { vendors, totals } = computed
  const aoa = []
  const merges = []
  const push = (row) => {
    aoa.push(row)
  }

  push(['견 적 서'])
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } })
  push([])
  push([`수신 : ${doc.customer || ''}`, '', '', '', '', '견적번호', '', doc.quoteNo || '', ''])
  merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: 4 } })
  merges.push({ s: { r: 2, c: 5 }, e: { r: 2, c: 6 } })
  merges.push({ s: { r: 2, c: 7 }, e: { r: 2, c: 8 } })
  push([`현장 : ${doc.site || ''}`, '', '', '', '', '견적일자', '', dateDot(doc.date), ''])
  merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: 4 } })
  merges.push({ s: { r: 3, c: 5 }, e: { r: 3, c: 6 } })
  merges.push({ s: { r: 3, c: 7 }, e: { r: 3, c: 8 } })
  push(['', '', '', '', '', '유효기간', '', `${dateDot(addDays(doc.date, doc.validDays))}까지`, ''])
  merges.push({ s: { r: 4, c: 5 }, e: { r: 4, c: 6 } })
  merges.push({ s: { r: 4, c: 7 }, e: { r: 4, c: 8 } })
  push([])

  const headerRow = ['No', '품명', '규격', '단위', '수량', '단가', '공급가액', '세액', '비고']
  push(headerRow)

  let no = 0
  vendors.forEach((v) => {
    if (v.rows.length === 0) return
    if (doc.showGroups && v.process) {
      push([`■ ${v.process}`, '', '', '', '', '', '', '', ''])
      merges.push({ s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 8 } })
    }
    v.rows.forEach((r) => {
      no += 1
      const supply = Math.round(r.supplyLine)
      const vat = Math.round(r.vatLine)
      push([no, r.name, r.spec, r.unit, r.qty, r.sellUnit, supply, vat, r.note || ''])
    })
  })

  push(['', '', '', '', '', '공급가액 합계', Math.round(totals.supply), '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 4 } })
  push(['', '', '', '', '', '부가세 (10%)', Math.round(totals.vat), '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 4 } })
  push(['', '', '', '', '', '합계 금액', Math.round(totals.total), '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 4 } })
  push([])

  const block = (label, value) => {
    push(['', label, value, '', '', '', '', '', ''])
    merges.push({ s: { r: aoa.length - 1, c: 2 }, e: { r: aoa.length - 1, c: 8 } })
  }
  if (doc.payment) block('결제조건', doc.payment)
  if (doc.note) block('특기사항', doc.note)
  push([])

  const sup = (l1, v1, l2, v2) => {
    push(['', l1, v1, '', l2, v2, '', '', ''])
    merges.push({ s: { r: aoa.length - 1, c: 2 }, e: { r: aoa.length - 1, c: 3 } })
    merges.push({ s: { r: aoa.length - 1, c: 5 }, e: { r: aoa.length - 1, c: 7 } })
  }
  sup('상호', company.name || '', '사업자등록번호', company.bizNo || '')
  sup('대표자', company.ceo || '', '업태 / 종목', `${company.bizType || ''} / ${company.bizItem || ''}`.replace(/^ \/ | \/ $/g, ''))
  sup('주소', company.address || '', '연락처', company.phone || '')
  sup('계좌번호', company.account || '', '이메일', company.email || '')

  const cols = [6, 34, 22, 8, 9, 14, 16, 13, 20]
  const ws = buildSheet(aoa, cols, merges)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '견적서')
  const name = `견적서_${(doc.customer || '고객').replace(/[\\/:*?"<>|]/g, '')}_${(doc.date || '').replace(/-/g, '')}.xlsx`
  XLSX.writeFile(wb, name)
  return name
}

export function exportInternalSheet(computed, company, doc) {
  const { vendors, totals, settings } = computed
  const aoa = []
  const merges = []
  const push = (row) => aoa.push(row)

  push(['원가·마진 대조표 (내부용)'])
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 11 } })
  push([`${company.name || ''} · ${doc.customer || ''}${doc.site ? ' / ' + doc.site : ''}`])
  merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: 11 } })
  push([`견적번호 ${doc.quoteNo || ''} · 견적일 ${dateDot(doc.date)} · ${marginSummary(settings)}`])
  merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: 11 } })
  push(['※ 이 시트는 내부 관리용입니다. 고객에게 전달하지 마세요.'])
  merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: 11 } })
  push([])

  push(['No', '품명', '규격', '단위', '수량', '원가단가', '원가금액', '마진적용', '판매단가', '판매금액', '마진액', '마진율(%)'])
  let no = 0
  vendors.forEach((v) => {
    if (v.rows.length === 0) return
    push([`■ ${v.name}${v.process ? ` (${v.process})` : ''}`])
    merges.push({ s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 11 } })
    v.rows.forEach((r) => {
      no += 1
      const applied =
        r.marginMode !== 'inherit'
          ? `${r.effectiveMarginType === 'percent' ? pct(r.effectiveMarginValue) + '%' : '+' + Math.round(r.effectiveMarginValue)} (품목)`
          : v.marginMode !== 'inherit'
            ? `${r.effectiveMarginType === 'percent' ? pct(r.effectiveMarginValue) + '%' : '+' + Math.round(r.effectiveMarginValue)} (업체)`
            : `${pct(r.effectiveMarginValue)}%`
      push([
        no,
        r.name,
        r.spec,
        r.unit,
        r.qty,
        r.costUnit,
        Math.round(r.costLine),
        applied,
        r.sellUnit,
        Math.round(r.sellLine),
        Math.round(r.marginAmount),
        Math.round(r.marginPct * 10) / 10
      ])
    })
    push(['', '소계', '', '', '', '', Math.round(v.totals.cost), '', '', Math.round(v.totals.sell), Math.round(v.totals.margin), Math.round(v.totals.marginPct * 10) / 10])
  })

  push([])
  const sum = (label, value, fmt) => {
    push(['', label, '', '', '', '', '', '', '', value, '', ''])
    merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 8 } })
    return fmt
  }
  push(['', '총 원가 (하청 합계)', '', '', '', '', '', '', Math.round(totals.cost), '', '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 7 } })
  push(['', '총 공급가액 (마진 반영)', '', '', '', '', '', '', Math.round(totals.supply), '', '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 7 } })
  push(['', '총 마진액', '', '', '', '', '', '', Math.round(totals.margin), '', '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 7 } })
  push(['', '평균 마진율 (원가 대비, %)', '', '', '', '', '', '', Math.round(totals.marginPct * 10) / 10, '', '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 7 } })
  push(['', '부가세', '', '', '', '', '', '', Math.round(totals.vat), '', '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 7 } })
  push(['', '최종 고객 견적가 (VAT 포함)', '', '', '', '', '', '', Math.round(totals.total), '', '', ''])
  merges.push({ s: { r: aoa.length - 1, c: 1 }, e: { r: aoa.length - 1, c: 7 } })

  const cols = [5, 30, 20, 7, 8, 12, 13, 15, 12, 14, 12, 11]
  const ws = buildSheet(aoa, cols, merges)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '원가마진대조표')
  const name = `원가대조표_${(doc.customer || '고객').replace(/[\\/:*?"<>|]/g, '')}_${(doc.date || '').replace(/-/g, '')}.xlsx`
  XLSX.writeFile(wb, name)
  return name
}

// 샘플 엑셀 양식 다운로드 (빈 견적 입력 양식)
export function downloadTemplate() {
  const aoa = [
    ['품명', '규격', '단위', '수량', '단가', '비고'],
    ['예) 내부 마감재 철거', '벽체·천장', '㎡', 100, 9500, '2층'],
    ['예) 폐기물 수납·운반', '5톤 카고', '㎥', 30, 78000, '']
  ]
  const ws = buildSheet(aoa, [30, 22, 8, 9, 12, 22])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '견적입력')
  XLSX.writeFile(wb, '하청견적_입력양식.xlsx')
}
