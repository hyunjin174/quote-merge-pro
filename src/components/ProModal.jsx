import { proFeatures } from '../lib/sample'
import Icon from './Icons'

export default function ProModal({ open, onClose }) {
  if (!open) return null
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="pro-hero">
          <span className="badge badge-pro">
            <Icon name="sparkle" size={11} /> PRO 준비 중
          </span>
          <h2>견적 업무를 팀 전체로</h2>
          <p>
            지금은 모든 기능을 무료로 쓸 수 있는 베타 기간입니다. Pro 플랜은 카톡·PDF 견적서 자동 인식과 팀 공유를
            더해 월 19,900원으로 출시될 예정입니다.
          </p>
          <div className="pro-price">
            <b>월 19,900원</b>
            <span>· VAT 별도 · 팀 5인 기준</span>
          </div>
        </div>
        <div className="modal-body" style={{ padding: 0 }}>
          <table className="pro-tbl">
            <thead>
              <tr>
                <th>기능</th>
                <th>무료 (베타)</th>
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
          <div style={{ padding: 20 }}>
            <div className="notice">
              <Icon name="bolt" size={16} />
              <div>
                <b>베타 기간에는 결제가 없습니다.</b> 무료 체험 중 만든 견적서는 그대로 사용할 수 있고, Pro 출시 후에도
                기존 양식은 유지됩니다. 출시 알림은 이 사이트 공지로 안내할 예정입니다.
              </div>
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn btn-primary" onClick={onClose}>
            무료로 계속 사용하기
          </button>
        </div>
      </div>
    </div>
  )
}
