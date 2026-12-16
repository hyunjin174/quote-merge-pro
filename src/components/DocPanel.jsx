import { useRef, useState } from 'react'
import { fileToDataUrl } from '../lib/image'
import { loadProfiles, saveProfiles, MAX_PROFILES } from '../lib/license'
import { uid } from '../lib/format'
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

export default function DocPanel({ company, setCompany, doc, setDoc, onToast, pro = false, onOpenPro }) {
  const setC = (patch) => setCompany({ ...company, ...patch })
  const setD = (patch) => setDoc({ ...doc, ...patch })
  const [profiles, setProfiles] = useState(() => loadProfiles())
  const [activeProfileId, setActiveProfileId] = useState('')

  const applyProfile = (p) => {
    setCompany({ ...company, ...p.company })
    setActiveProfileId(p.id)
    onToast?.(`‘${p.name}’ 사업자 프로필로 전환했습니다.`)
  }

  const persist = (next, msg) => {
    if (saveProfiles(next)) {
      setProfiles(next)
      onToast?.(msg)
      return true
    }
    onToast?.('저장 공간이 부족해 프로필을 저장하지 못했습니다. 로고·직인 이미지를 줄여 주세요.')
    return false
  }

  const saveCurrent = () => {
    const name = (company.name || '').trim() || `사업자 ${profiles.length + 1}`
    if (activeProfileId) {
      const next = profiles.map((p) =>
        p.id === activeProfileId ? { ...p, name, company: { ...company }, updatedAt: new Date().toISOString() } : p
      )
      persist(next, `‘${name}’ 프로필을 업데이트했습니다.`)
      return
    }
    addNew()
  }

  const addNew = () => {
    if (profiles.length >= MAX_PROFILES) {
      onToast?.(`프로필은 최대 ${MAX_PROFILES}개까지 저장할 수 있습니다. 기존 프로필을 삭제해 주세요.`)
      return
    }
    const name = (company.name || '').trim() || `사업자 ${profiles.length + 1}`
    const p = { id: uid('p'), name, company: { ...company }, updatedAt: new Date().toISOString() }
    if (persist([...profiles, p], `‘${name}’ 프로필을 저장했습니다. (${profiles.length + 1}/${MAX_PROFILES})`)) {
      setActiveProfileId(p.id)
    }
  }

  const removeProfile = (id) => {
    const p = profiles.find((x) => x.id === id)
    if (!window.confirm(`‘${p?.name || '프로필'}’을(를) 삭제할까요?`)) return
    persist(
      profiles.filter((x) => x.id !== id),
      '프로필을 삭제했습니다.'
    )
    if (activeProfileId === id) setActiveProfileId('')
  }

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

      {pro ? (
        <div className="card">
          <div className="card-head">
            <Icon name="copy" size={17} />
            <div style={{ flex: 1 }}>
              <div className="title">사업자 프로필</div>
              <div className="sub">
                최대 {MAX_PROFILES}개 사업자 정보를 저장해 두고 한 번에 전환합니다 · {profiles.length}/{MAX_PROFILES}
              </div>
            </div>
            <span className="badge badge-pro">
              <Icon name="sparkle" size={11} /> PRO
            </span>
          </div>
          <div className="card-body">
            {profiles.length === 0 ? (
              <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 10px', lineHeight: 1.6 }}>
                위 ‘우리 회사 정보’를 입력한 뒤 저장하면 이 브라우저에 사업자 프로필로 보관됩니다.
              </p>
            ) : (
              <div className="profile-list">
                {profiles.map((p) => (
                  <div className={`profile-item ${activeProfileId === p.id ? 'active' : ''}`} key={p.id}>
                    <div className="profile-main">
                      <b>{p.name}</b>
                      <span>
                        {p.company?.bizNo ? `사업자 ${p.company.bizNo}` : '사업자번호 미입력'}
                        {p.company?.ceo ? ` · 대표 ${p.company.ceo}` : ''}
                      </span>
                    </div>
                    <button
                      className={`btn btn-sm ${activeProfileId === p.id ? 'btn-ghost' : ''}`}
                      onClick={() => applyProfile(p)}
                      disabled={activeProfileId === p.id}
                    >
                      {activeProfileId === p.id ? '사용 중' : '전환'}
                    </button>
                    <button className="icon-btn" title="프로필 삭제" onClick={() => removeProfile(p.id)}>
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button className="btn btn-sm btn-primary" onClick={saveCurrent}>
                <Icon name="check" size={13} /> {activeProfileId ? '현재 정보로 프로필 업데이트' : '현재 회사 정보 저장'}
              </button>
              <button className="btn btn-sm" onClick={addNew} disabled={profiles.length >= MAX_PROFILES}>
                <Icon name="plus" size={13} /> 새 프로필로 추가
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="card pro-locked-card">
          <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Icon name="lock" size={16} />
            <div style={{ flex: 1, minWidth: 180 }}>
              <b style={{ fontSize: 13 }}>사업자 프로필 5개 저장·전환</b>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Pro 라이선스를 활성화하면 여러 사업자 정보를 전환할 수 있습니다.</div>
            </div>
            <button className="btn btn-sm" onClick={onOpenPro}>
              <Icon name="sparkle" size={13} /> Pro 안내
            </button>
          </div>
        </div>
      )}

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
