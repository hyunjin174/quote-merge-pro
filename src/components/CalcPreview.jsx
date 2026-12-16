import { won, pct } from '../lib/format'
import Icon from './Icons'

function RowMargin({ row, onRowChange }) {
  const hasOverride = row.marginMode && row.marginMode !== 'inherit'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'flex-end' }}>
      <input
        className="cell num"
        inputMode="decimal"
        style={{ width: 58, background: hasOverride ? '#eef2ff' : 'transparent', fontWeight: hasOverride ? 700 : 400 }}
        value={hasOverride ? String(row.marginValue ?? '') : ''}
        placeholder={row.effectiveMarginType === 'percent' ? `${pct(row.effectiveMarginValue)}%` : '정액'}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^0-9.\-]/g, '')
          onRowChange(row.id, raw === '' ? { marginMode: 'inherit', marginValue: 0 } : { marginMode: 'percent', marginValue: raw })
        }}
        title="이 품목만 다른 마진율 적용"
        aria-label={`${row.name} 개별 마진`}
      />
      {hasOverride && (
        <button
          className="icon-btn"
          style={{ width: 22, height: 22 }}
          title="개별 마진 해제"
          onClick={() => onRowChange(row.id, { marginMode: 'inherit', marginValue: 0 })}
        >
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  )
}

export default function CalcPreview({ vendors, totals, onRowChange }) {
  return (
    <div className="card">
      <div className="card-head">
        <Icon name="sheet" size={17} />
        <div>
          <div className="title">변환 결과</div>
          <div className="sub">원가 → 판매단가 자동 계산 · 마지막 칸에 품목별 마진을 직접 넣을 수 있습니다</div>
        </div>
      </div>
      {vendors.map((v) => (
        <div key={v.id} style={{ borderTop: '1px solid var(--line)' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 16px',
              background: '#fbfcfe',
              fontSize: 13
            }}
          >
            <span className="dot" style={{ background: 'var(--brand)' }} />
            <b>{v.name}</b>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>{v.process}</span>
            <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--muted)' }}>
              원가 <b style={{ color: 'var(--cost)' }}>{won(v.totals.cost)}</b> → 판매{' '}
              <b style={{ color: 'var(--money)' }}>{won(v.totals.supply)}</b> ({pct(v.totals.marginPct)}%)
            </span>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <colgroup>
                <col />
                <col style={{ width: 150 }} />
                <col style={{ width: 56 }} />
                <col style={{ width: 74 }} />
                <col style={{ width: 108 }} />
                <col style={{ width: 108 }} />
                <col style={{ width: 116 }} />
                <col style={{ width: 96 }} />
                <col style={{ width: 64 }} />
                <col style={{ width: 92 }} />
              </colgroup>
              <thead>
                <tr>
                  <th>품명</th>
                  <th>규격</th>
                  <th>단위</th>
                  <th className="num">수량</th>
                  <th className="num">원가단가</th>
                  <th className="num">판매단가</th>
                  <th className="num">판매금액</th>
                  <th className="num">마진액</th>
                  <th className="num">마진율</th>
                  <th className="num">개별 마진</th>
                </tr>
              </thead>
              <tbody>
                {v.rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ maxWidth: 280 }}>
                      <div
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                          padding: '4px 8px'
                        }}
                        title={r.name}
                      >
                        {r.name || '—'}
                      </div>
                    </td>
                    <td style={{ color: 'var(--muted)', fontSize: 12 }}>{r.spec}</td>
                    <td style={{ color: 'var(--muted)', fontSize: 12 }}>{r.unit}</td>
                    <td className="calc">{won(r.qty)}</td>
                    <td className="calc" style={{ color: 'var(--cost)' }}>
                      {won(r.costUnit)}
                    </td>
                    <td className="calc" style={{ color: 'var(--money)' }}>
                      {won(r.sellUnit)}
                    </td>
                    <td className="calc">{won(r.sellLine)}</td>
                    <td className="calc" style={{ color: r.marginAmount >= 0 ? 'var(--money)' : 'var(--danger)' }}>
                      {won(r.marginAmount)}
                    </td>
                    <td className="calc">{pct(r.marginPct)}%</td>
                    <td style={{ paddingRight: 8 }}>
                      <RowMargin row={r} onRowChange={(rid, patch) => onRowChange(v.id, rid, patch)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={6} style={{ textAlign: 'right', fontWeight: 700, fontSize: 12, color: 'var(--muted)', padding: '9px 10px' }}>
                    {v.name} 소계
                  </td>
                  <td className="calc" style={{ fontWeight: 800 }}>
                    {won(v.totals.supply)}
                  </td>
                  <td className="calc" style={{ fontWeight: 800, color: 'var(--money)' }}>
                    {won(v.totals.margin)}
                  </td>
                  <td className="calc" style={{ fontWeight: 800 }}>
                    {pct(v.totals.marginPct)}%
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ))}

      <div
        style={{
          display: 'flex',
          gap: 18,
          flexWrap: 'wrap',
          alignItems: 'center',
          padding: '14px 18px',
          borderTop: '1px solid var(--line)',
          background: '#fbfcfe'
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>총 합계</span>
        <span style={{ fontSize: 13 }}>
          공급가액 <b style={{ fontVariantNumeric: 'tabular-nums' }}>{won(totals.supply)}원</b>
        </span>
        <span style={{ fontSize: 13 }}>
          부가세 <b style={{ fontVariantNumeric: 'tabular-nums' }}>{won(totals.vat)}원</b>
        </span>
        <span style={{ fontSize: 13 }}>
          합계 <b style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--brand)' }}>{won(totals.total)}원</b>
        </span>
        <span style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--money)', fontWeight: 800 }}>
          마진 {won(totals.margin)}원 ({pct(totals.marginPct)}%)
        </span>
      </div>
    </div>
  )
}
