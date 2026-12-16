import { useEffect, useState } from 'react'
import { proFeatures } from '../lib/sample'
import { DEMO_KEY } from '../lib/license'
import Icon from './Icons'

const PLANS = [
  {
    id: 'monthly',
    name: '월 구독',
    price: '19,900원',
    unit: '/ 월 · VAT 별도',
    desc: '현장이 여러 곳이거나 팀에서 계속 쓸 때',
    items: ['모든 기능 무제한 사용', '무료 출력물 브랜드 문구 제거', '사업자 프로필 최대 5개 전환', '견적 이력 최근 50건 저장·불러오기']
  },
  {
    id: 'lifetime',
    name: '평생 소장 패키지',
    price: '49,000원',
    unit: '/ 1회 결제',
    desc: '한 번 결제하고 업데이트 포함 계속 소장',
    badge: '가장 인기',
    items: ['월 구독의 모든 Pro 기능', '평생 라이선스 키 발급', '단독 실행 HTML 번들 제공', '추후 양식 업데이트 무료']
  },
  {
    id: 'kmong',
    name: '크몽 맞춤 세팅',
    price: '별도 견적',
    unit: '크몽 메시지 상담',
    desc: '회사 견적서 양식·로고·직인·품목 세팅 대행',
    items: ['회사 양식에 맞춘 초기 세팅', '직원용 사용 안내', '맞춤 세팅 후 Pro 라이선스 발급']
  }
]

export default function ProModal({ open, onClose, license, onActivate, onDeactivate, notice }) {
  const [keyInput, setKeyInput] = useState('')
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    if (!open) return
    setMsg(null)
    setKeyInput('')
  }, [open])

  if (!open) return null

  const submitKey = () => {
    const res = onActivate(keyInput)
    if (res?.ok) {
      setMsg({ type: 'ok', text: res.message })
      setKeyInput('')
    } else {
      setMsg({ type: 'err', text: res?.message || '라이선스 키를 확인해 주세요.' })
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-wide" role="dialog" aria-modal="true">
        <div className="pro-hero">
          <span className="badge badge-pro">
            <Icon name="sparkle" size={11} /> {license?.pro ? 'PRO 활성화됨' : '무료 체험 → PRO 업그레이드'}
          </span>
          <h2>견적서에 우리 회사 브랜드만 남기세요</h2>
          <p>
            무료 체험에서도 파일 업로드(엑셀·PDF·이미지·한글), 마진 계산, PDF·엑셀 다운로드가 모두 동작합니다. Pro로
            업그레이드하면 출력물 하단 브랜드 문구가 사라지고, 사업자 프로필 5개 전환과 견적 이력 50건 보관이 열립니다.
          </p>
        </div>

        <div className="modal-body" style={{ padding: 0 }}>
          {notice && (
            <div className="pro-notice">
              <Icon name="lock" size={14} /> {notice}
            </div>
          )}

          {/* 요금제 */}
          <div className="pro-section">
            <div className="pro-section-title">요금제</div>
            <div className="pro-plans">
              {PLANS.map((p) => (
                <div className={`pro-plan ${p.badge ? 'featured' : ''}`} key={p.id}>
                  {p.badge && <span className="pro-plan-badge">{p.badge}</span>}
                  <div className="pro-plan-name">{p.name}</div>
                  <div className="pro-plan-price">
                    <b>{p.price}</b>
                    <span>{p.unit}</span>
                  </div>
                  <div className="pro-plan-desc">{p.desc}</div>
                  <ul>
                    {p.items.map((it) => (
                      <li key={it}>
                        <Icon name="check" size={12} stroke={3} /> {it}
                      </li>
                    ))}
                  </ul>
                  <button
                    className={`btn btn-sm ${p.badge ? 'btn-primary' : ''}`}
                    onClick={() => {
                      document.getElementById('pro-license-input')?.focus()
                      setMsg({ type: 'info', text: '결제 연동 준비 중입니다. 발급받은 라이선스 키를 아래에 입력하거나, 테스트용 데모 키로 먼저 체험해 보세요.' })
                    }}
                  >
                    라이선스 키 입력하기
                  </button>
                </div>
              ))}
            </div>
            <div className="pro-pay-note">
              * 결제·키 발급은 크몽 ‘견적서 통합 변환기’ 또는 운영 안내 채널을 통해 순차 오픈됩니다. 이 화면에서는 결제가
              진행되지 않습니다.{' '}
              <a
                className="link-btn"
                href={`${import.meta.env.BASE_URL}standalone.html`}
                download="견적서통합변환기-단독실행.html"
                style={{ textDecoration: 'none' }}
              >
                오프라인 단독 실행 HTML 받기
              </a>
            </div>
          </div>

          {/* 라이선스 키 */}
          <div className="pro-section">
            <div className="pro-section-title">Pro 라이선스 키 인증</div>
            {license?.pro ? (
              <div className="pro-active-box">
                <div>
                  <b>
                    <Icon name="check" size={14} stroke={3} /> Pro 활성화됨
                  </b>
                  <div className="pro-active-key">
                    {license.key} {license.demo ? '· 데모 키' : ''}
                    <span> — 브랜드 문구 제거 · 사업자 프로필 5개 · 견적 이력 50건 사용 가능</span>
                  </div>
                </div>
                <button className="btn btn-sm btn-ghost" onClick={onDeactivate}>
                  라이선스 해제
                </button>
              </div>
            ) : (
              <>
                <div className="license-row">
                  <input
                    id="pro-license-input"
                    className="input"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && submitKey()}
                    placeholder="QMPRO-XXXX-XXXX-XXXX"
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <button className="btn btn-primary" onClick={submitKey} disabled={!keyInput.trim()}>
                    인증
                  </button>
                </div>
                <div className="license-demo">
                  테스트용 데모 키:{' '}
                  <button className="link-btn" onClick={() => setKeyInput(DEMO_KEY)}>
                    {DEMO_KEY}
                  </button>{' '}
                  <span>(누르면 입력칸에 채워집니다)</span>
                </div>
              </>
            )}
            {msg && <div className={`license-msg ${msg.type}`}>{msg.text}</div>}
          </div>

          {/* 기능 비교 */}
          <div className="pro-section" style={{ paddingBottom: 6 }}>
            <div className="pro-section-title">무료 체험 vs Pro</div>
            <table className="pro-tbl">
              <thead>
                <tr>
                  <th>기능</th>
                  <th>무료 체험</th>
                  <th>Pro</th>
                </tr>
              </thead>
              <tbody>
                {proFeatures.map((f) => (
                  <tr key={f.label}>
                    <td style={{ fontWeight: 600 }}>{f.label}</td>
                    <td className="free">{f.free}</td>
                    <td className="pro">{f.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ padding: '0 20px 18px' }}>
            <div className="notice">
              <Icon name="bolt" size={16} />
              <div>
                <b>키는 이 브라우저에만 저장됩니다.</b> 서버로 전송되지 않으며, 인터넷 없이도 체크섬으로 오프라인
                검증됩니다. 브라우저 데이터를 삭제하면 키를 다시 입력해야 합니다.
              </div>
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn btn-primary" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
