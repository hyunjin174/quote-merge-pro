import { useRef } from 'react'
import { fileToDataUrl } from '../lib/image'
import Icon from './Icons'

function Field({ label, children, hint }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <span style={{ fontSize: 11, color: 'var(--muted)' }}>{hint}</span>}
    </div>
  )
}

function ImageTile({ label, hint, value, onChange, onToast }) {
  const ref = useRef(null)
  return (
    <div className="upload-tile">
      <div className="thumb">{value ? <img src={value} alt={label} /> : <Icon name="stamp" size={18} />}</div>
      <div className="meta">
        <b>{label}</b>
        <span>{value ? '등록됨 · 교체 가능' : hint}</span>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            const data = await fileToDataUrl(f, label === '직인·도장' ? 320 : 480)
            onChange(data)
            onToast?.(`${label} 이미지를 저장했습니다.`)
          } catch (err) {
            onToast?.('이미지를 불러오지 못했습니다. 다른 파일로 시도해 주세요.')
          }
        }}
      />
      <button className="btn btn-sm" onClick={() => ref.current?.click()}>
        {value ? '교체' : '업로드'}
      </button>
      {value && (
        <button className="icon-btn" title="삭제" onClick={() => onChange('')}>
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  )
}

export default function DocPanel({ company, setCompany, doc, setDoc, onToast }) {
  const setC = (patch) => setCompany({ ...company, ...patch })
  const setD = (patch) => setDoc({ ...doc, ...patch })

  return (
    <>
      <div className="card">
        <div className="card-head">
          <Icon name="settings" size={17} />
          <div style={{ flex: 1 }}>
            <div className="title">우리 회사 정보</div>
            <div className="sub">한 번 입력하면 이 브라우저에 저장됩니다</div>
          </div>
          <span className="badge badge-money">
            <Icon name="check" size={11} stroke={3} /> 자동 저장
          </span>
        </div>
        <div className="card-body">
          <div className="grid-2">
            <Field label="상호">
              <input className="input" value={company.name} onChange={(e) => setC({ name: e.target.value })} placeholder="(주)동준산업" />
            </Field>
            <Field label="사업자등록번호">
              <input
                className="input"
                value={company.bizNo}
                onChange={(e) => setC({ bizNo: e.target.value })}
                placeholder="123-45-67890"
              />
            </Field>
            <Field label="대표자">
              <input className="input" value={company.ceo} onChange={(e) => setC({ ceo: e.target.value })} placeholder="임현준" />
            </Field>
            <Field label="연락처">
              <input className="input" value={company.phone} onChange={(e) => setC({ phone: e.target.value })} placeholder="010-0000-0000" />
            </Field>
            <Field label="업태">
              <input className="input" value={company.bizType} onChange={(e) => setC({ bizType: e.target.value })} placeholder="건설업" />
            </Field>
            <Field label="종목">
              <input className="input" value={company.bizItem} onChange={(e) => setC({ bizItem: e.target.value })} placeholder="철거·해체" />
            </Field>
          </div>
          <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
            <Field label="주소">
              <input className="input" value={company.address} onChange={(e) => setC({ address: e.target.value })} placeholder="충남 보령시 …" />
            </Field>
            <div className="grid-2">
              <Field label="이메일">
                <input className="input" value={company.email} onChange={(e) => setC({ email: e.target.value })} placeholder="billing@company.co.kr" />
              </Field>
              <Field label="입금 계좌">
                <input
                  className="input"
                  value={company.account}
                  onChange={(e) => setC({ account: e.target.value })}
                  placeholder="농협 302-0000-0000-00"
                />
              </Field>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            <ImageTile label="로고" hint="PNG·JPG (견적서 좌측 상단)" value={company.logo} onChange={(v) => setC({ logo: v })} onToast={onToast} />
            <ImageTile label="직인·도장" hint="스캔·사진 (견적서 우측 하단)" value={company.stamp} onChange={(v) => setC({ stamp: v })} onToast={onToast} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Icon name="file" size={17} />
          <div>
            <div className="title">받는 곳 · 견적 조건</div>
            <div className="sub">제출용 견적서에 표시되는 정보</div>
          </div>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gap: 12 }}>
            <Field label="수신처 (고객사)">
              <input
                className="input"
                value={doc.customer}
                onChange={(e) => setD({ customer: e.target.value })}
                placeholder="○○건설(주) 귀하"
              />
            </Field>
            <Field label="현장명">
              <input className="input" value={doc.site} onChange={(e) => setD({ site: e.target.value })} placeholder="보령 ○○아파트 철거·원상복구" />
            </Field>
            <div className="grid-2">
              <Field label="견적일자">
                <input className="input" type="date" value={doc.date} onChange={(e) => setD({ date: e.target.value })} />
              </Field>
              <Field label="유효기간">
                <select className="select" value={doc.validDays} onChange={(e) => setD({ validDays: Number(e.target.value) })}>
                  <option value={7}>7일</option>
                  <option value={14}>14일</option>
                  <option value={30}>30일</option>
                  <option value={60}>60일</option>
                  <option value={90}>90일</option>
                </select>
              </Field>
            </div>
            <Field label="견적번호">
              <input className="input" value={doc.quoteNo} onChange={(e) => setD({ quoteNo: e.target.value })} placeholder="Q-20261216-01" />
            </Field>
            <Field label="결제조건">
              <input
                className="input"
                value={doc.payment}
                onChange={(e) => setD({ payment: e.target.value })}
                placeholder="계약금 30% / 중도금 40% / 잔금 30% (완료 후 10일 이내)"
              />
            </Field>
            <Field label="특기사항">
              <textarea
                className="textarea"
                value={doc.note}
                onChange={(e) => setD({ note: e.target.value })}
                placeholder={'· 상기 금액은 부가세 별도/포함 여부를 확인해 주세요.\n· 폐기물 처리비는 실제 반출량에 따라 정산합니다.'}
              />
            </Field>
            <div style={{ display: 'grid', gap: 8, paddingTop: 2 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--ink-2)' }}>
                <input type="checkbox" checked={doc.showGroups} onChange={(e) => setD({ showGroups: e.target.checked })} />
                견적서에 공정 구분(철거·폐기물·설비) 표시
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--ink-2)' }}>
                <input type="checkbox" checked={doc.showNotes} onChange={(e) => setD({ showNotes: e.target.checked })} />
                품목별 비고 표시
              </label>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
