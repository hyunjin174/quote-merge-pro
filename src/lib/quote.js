// 견적 계산 엔진: 원가 → 마진 적용 → 단수 처리 → 부가세

export const ROUND_UNITS = [
  { value: 1, label: '원' },
  { value: 10, label: '십원' },
  { value: 100, label: '백원' },
  { value: 1000, label: '천원' }
]

export const VAT_RATE = 0.1

export function roundTo(value, unit = 1, mode = 'floor') {
  const u = Number(unit) || 1
  const v = Number(value) || 0
  if (u <= 1) return Math.round(v)
  const q = v / u
  const r = mode === 'round' ? Math.round(q) : Math.floor(q)
  return r * u
}

function marginOf(scope, settings, vendorMargin) {
  // scope: { marginMode:'inherit'|'percent'|'fixed', marginValue }
  if (scope && scope.marginMode === 'percent') return { type: 'percent', value: Number(scope.marginValue) || 0 }
  if (scope && scope.marginMode === 'fixed') return { type: 'fixed', value: Number(scope.marginValue) || 0 }
  if (vendorMargin) return vendorMargin
  return { type: 'percent', value: Number(settings.globalMargin) || 0 }
}

/**
 * vendors: [{ id, name, process, marginMode, marginValue, rows:[{qty, price, marginMode, marginValue, ...}] }]
 * settings: { globalMargin, roundingUnit, roundingMode, vatMode:'exclusive'|'inclusive' }
 */
export function computeQuote(vendors, settings) {
  const unit = Number(settings.roundingUnit) || 1
  const rmode = settings.roundingMode === 'round' ? 'round' : 'floor'
  const vatMode = settings.vatMode === 'inclusive' ? 'inclusive' : 'exclusive'
  const vatFactor = vatMode === 'inclusive' ? 1 + VAT_RATE : 1

  const outVendors = (vendors || []).map((v) => {
    const costLines = v.rows.map((r) => (Number(r.qty) || 0) * (Number(r.price) || 0))
    const costTotal = costLines.reduce((a, b) => a + b, 0)

    const vendorMargin =
      v.marginMode === 'percent'
        ? { type: 'percent', value: Number(v.marginValue) || 0 }
        : v.marginMode === 'fixed'
          ? { type: 'fixed', value: Number(v.marginValue) || 0 }
          : null

    // 업체 단위 정액 마진: 업체 소계에 더한 뒤 품목에 비례 배분
    const vendorFixedSellTotal =
      vendorMargin && vendorMargin.type === 'fixed' ? costTotal + vendorMargin.value : null

    const rows = v.rows.map((r, i) => {
      const qty = Number(r.qty) || 0
      const costUnit = Number(r.price) || 0
      const costLine = costLines[i]

      const m = marginOf(
        r.marginMode && r.marginMode !== 'inherit' ? r : null,
        settings,
        vendorMargin
      )

      let sellUnit = costUnit
      if (vendorFixedSellTotal != null && !(r.marginMode && r.marginMode !== 'inherit')) {
        sellUnit = costTotal > 0 ? costUnit * (vendorFixedSellTotal / costTotal) : costUnit
      } else if (m.type === 'percent') {
        sellUnit = costUnit * (1 + m.value / 100)
      } else {
        sellUnit = qty > 0 ? (costLine + m.value) / qty : costUnit + m.value
      }

      // 부가세 포함 모드면 표시 단가 자체에 VAT를 얹는다
      const sellUnitVat = sellUnit * vatFactor
      const sellUnitRounded = roundTo(sellUnitVat, unit, rmode)
      const sellLine = sellUnitRounded * qty
      const supplyLine = vatMode === 'inclusive' ? sellLine / (1 + VAT_RATE) : sellLine
      const vatLine = vatMode === 'inclusive' ? sellLine - supplyLine : Math.round(sellLine * VAT_RATE)

      const marginAmount = supplyLine - costLine
      const marginPct = costLine > 0 ? (marginAmount / costLine) * 100 : 0

      return {
        ...r,
        qty,
        costUnit,
        costLine,
        sellUnit: sellUnitRounded,
        sellLine,
        supplyLine,
        vatLine,
        marginAmount,
        marginPct,
        effectiveMarginType: m.type,
        effectiveMarginValue: m.value
      }
    })

    const cost = rows.reduce((a, r) => a + r.costLine, 0)
    const sell = rows.reduce((a, r) => a + r.sellLine, 0)
    const supply = rows.reduce((a, r) => a + r.supplyLine, 0)

    return {
      ...v,
      rows,
      totals: {
        cost,
        sell,
        supply,
        margin: supply - cost,
        marginPct: cost > 0 ? ((supply - cost) / cost) * 100 : 0
      }
    }
  })

  const cost = outVendors.reduce((a, v) => a + v.totals.cost, 0)
  const lineSum = outVendors.reduce((a, v) => a + v.totals.sell, 0)

  let supply, vat, total
  if (vatMode === 'inclusive') {
    total = lineSum
    supply = Math.round(total / (1 + VAT_RATE))
    vat = total - supply
  } else {
    supply = lineSum
    vat = outVendors.reduce((a, v) => a + v.rows.reduce((b, r) => b + r.vatLine, 0), 0)
    total = supply + vat
  }

  const margin = supply - cost

  return {
    vendors: outVendors,
    totals: {
      cost,
      supply,
      vat,
      total,
      margin,
      marginPct: cost > 0 ? (margin / cost) * 100 : 0,
      costPct: total > 0 ? (cost / total) * 100 : 0
    },
    settings: { ...settings, vatMode }
  }
}

export function itemCount(vendors) {
  return (vendors || []).reduce((a, v) => a + v.rows.length, 0)
}
