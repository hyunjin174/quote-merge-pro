import Icon from './Icons'

export default function Stepper({ step, setStep, summary }) {
  const items = [
    { n: 1, label: '하청 견적 취합', hint: summary.vendors ? `${summary.vendors}개 업체 · ${summary.items}개 품목` : '엑셀·붙여넣기' },
    { n: 2, label: '마진·단가 변환', hint: '마진율·단수·부가세' },
    { n: 3, label: '견적서 발행', hint: 'PDF·엑셀' }
  ]
  return (
    <div className="stepbar no-print">
      <div className="container">
        <div className="steps" role="tablist">
          {items.map((it) => (
            <button
              key={it.n}
              role="tab"
              aria-selected={step === it.n}
              className={`step ${step === it.n ? 'active' : ''} ${step > it.n ? 'done' : ''}`}
              onClick={() => setStep(it.n)}
            >
              <span className="step-num">{step > it.n ? <Icon name="check" size={13} stroke={2.6} /> : it.n}</span>
              <span>{it.label}</span>
              <span className="step-hint">{it.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
