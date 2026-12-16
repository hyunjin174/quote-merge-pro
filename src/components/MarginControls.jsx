import { won, pct } from '../lib/format'
import { ROUND_UNITS } from '../lib/quote'
import Icon from './Icons'

const CHIPS = [5, 10, 15, 20, 25, 30]

export default function MarginControls({ settings, setSettings, vendors, onChangeVendor }) {
  const set = (patch) => setSettings({ ...settings, ...patch })
  return (
    <>
      <div className="card">
        <div className="card-head">
          <Icon name="bolt" size={17} />
          <div>
            <div className="title">전체 마진율</div>
            <div className="sub">모든 업체·품목에 한 번에 적용</div>
          </div>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input
                className="input"
                inputMode="decimal"
                value={String(settings.globalMargin ?? '')}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9.\-]/g, '')
                  set({ globalMargin: raw === '' ? 0 : raw })
                }}
                style={{ fontSize: 22, fontWeight: 800, paddingRight: 38, fontVariantNumeric: 'tabular-nums' }}
                aria-label="전체 마진율"
              />
              <span style={{ position: 'absolute', right: 14, top: 12, color: 'var(--muted)', fontWeight: 700 }}>%</span>
            </div>
          </div>
          <div className="chips" style={{ marginTop: 10 }}>
            {CHIPS.map((c) => (
              <button
                key={c}
                className={`chip ${Number(settings.globalMargin) === c ? 'on' : ''}`}
                onClick={() => set({ globalMargin: c })}
              >
                {c}%
              </button>
            ))}
          </div>

          <div style={{ marginTop: 16 }}>
            <div className="section-title">단수 처리</div>
            <div className="seg" style={{ marginBottom: 8 }}>
              {ROUND_UNITS.map((u) => (
                <button
                  key={u.value}
                  className={Number(settings.roundingUnit) === u.value ? 'on' : ''}
                  onClick={() => set({ roundingUnit: u.value })}
                >
                  {u.label}
                </button>
              ))}
            </div>
            <div className="seg">
              <button className={settings.roundingMode !== 'round' ? 'on' : ''} onClick={() => set({ roundingMode: 'floor' })}>
                절사
              </button>
              <button className={settings.roundingMode === 'round' ? 'on' : ''} onClick={() => set({ roundingMode: 'round' })}>
                반올림
              </button>
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '8px 0 0', lineHeight: 1.5 }}>
              판매 단가를 {ROUND_UNITS.find((u) => u.value === Number(settings.roundingUnit))?.label || '원'} 단위로{' '}
              {settings.roundingMode === 'round' ? '반올림' : '내림'} 처리합니다.
            </p>
          </div>

          <div style={{ marginTop: 16 }}>
            <div className="section-title">부가세</div>
            <div className="seg">
              <button
                className={settings.vatMode !== 'inclusive' ? 'on' : ''}
                onClick={() => set({ vatMode: 'exclusive' })}
              >
                별도 (10% 추가)
              </button>
              <button
                className={settings.vatMode === 'inclusive' ? 'on' : ''}
                onClick={() => set({ vatMode: 'inclusive' })}
              >
                포함
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Icon name="grid" size={17} />
          <div>
            <div className="title">업체별 마진</div>
            <div className="sub">업체 단위로 다르게 줄 때 (품목별은 오른쪽 표에서)</div>
          </div>
        </div>
        <div className="card-body" style={{ paddingTop: 6 }}>
          {vendors.map((v) => (
            <div className="vm-item" key={v.id}>
              <div className="vm-title">
                {v.name}
                <small>{v.process || '공정 미지정'}</small>
                <span className="right">
                  {won(v.totals.supply)}원
                  <em>{pct(v.totals.marginPct)}%</em>
                </span>
              </div>
              <div className="vm-controls">
                <select
                  className="select sm"
                  value={v.marginMode || 'inherit'}
                  onChange={(e) => onChangeVendor(v.id, { marginMode: e.target.value })}
                  aria-label={`${v.name} 마진 방식`}
                >
                  <option value="inherit">전체 따름</option>
                  <option value="percent">정률</option>
                  <option value="fixed">정액</option>
                </select>
                <input
                  className="input sm"
                  inputMode="decimal"
                  disabled={!v.marginMode || v.marginMode === 'inherit'}
                  value={v.marginMode === 'inherit' || !v.marginMode ? '' : String(v.marginValue ?? '')}
                  placeholder={v.marginMode === 'inherit' || !v.marginMode ? `${pct(settings.globalMargin)}` : '0'}
                  onChange={(e) => onChangeVendor(v.id, { marginValue: e.target.value.replace(/[^0-9.\-]/g, '') })}
                  style={{ textAlign: 'right' }}
                  aria-label={`${v.name} 마진 값`}
                />
                <span className="unit">
                  {v.marginMode === 'fixed' ? '원' : v.marginMode === 'percent' ? '%' : '% (전체)'}
                </span>
              </div>
            </div>
          ))}
          {vendors.length === 0 && <p style={{ color: 'var(--muted)', fontSize: 12.5 }}>업체를 먼저 추가하세요.</p>}
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: '8px 0 0', lineHeight: 1.5 }}>
            정액 마진은 업체 합계에 더한 뒤 품목 단가로 비례 배분됩니다. 단수 처리 후 목표 금액과 수백 원 정도 차이가
            날 수 있습니다.
          </p>
        </div>
      </div>

      <div className="insight" style={{ marginTop: 16 }}>
        <Icon name="shield" size={16} className="ico" />
        <div>
          마진·원가 정보는 <b>내부 화면과 내부용 엑셀에만</b> 표시됩니다. 고객용 견적서 PDF·엑셀에는 원가와 마진이
          포함되지 않습니다.
        </div>
      </div>
    </>
  )
}
