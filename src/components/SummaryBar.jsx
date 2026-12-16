import { won, pct } from '../lib/format'
import Icon from './Icons'

export default function SummaryBar({ totals, step, setStep, itemCount }) {
  const hasData = itemCount > 0
  return (
    <div className="summarybar no-print" role="status">
      <div className="sb-stats">
        <div className="sb-stat">
          <div className="k">
            <Icon name="lock" size={11} /> 내부 · 총 원가
          </div>
          <div className="v">{hasData ? won(totals.cost) : '—'} 원</div>
        </div>
        <div className="sb-stat">
          <div className="k">
            <Icon name="bolt" size={11} /> 총 마진액
          </div>
          <div className="v money">
            {hasData ? (totals.margin >= 0 ? '+' : '') + won(totals.margin) : '—'} 원
          </div>
        </div>
        <div className="sb-stat">
          <div className="k">평균 마진율</div>
          <div className="v warn">{hasData ? `${pct(totals.marginPct)}%` : '—'}</div>
        </div>
        <div className="sb-stat">
          <div className="k">최종 견적가 (VAT 포함)</div>
          <div className="v">{hasData ? won(totals.total) : '—'} 원</div>
        </div>
      </div>
      <div className="sb-cta">
        {step > 1 && (
          <button className="btn" onClick={() => setStep(step - 1)}>
            <Icon name="back" size={16} /> 이전
          </button>
        )}
        {step < 3 ? (
          <button className="btn btn-primary" onClick={() => setStep(step + 1)} disabled={!hasData}>
            {step === 1 ? '마진 적용하기' : '견적서 만들기'} <Icon name="arrow" size={16} />
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => window.print()} disabled={!hasData}>
            <Icon name="print" size={16} /> 인쇄 · PDF
          </button>
        )}
      </div>
    </div>
  )
}
