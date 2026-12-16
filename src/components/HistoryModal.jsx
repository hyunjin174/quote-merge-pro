import { won, dateDot } from '../lib/format'
import Icon from './Icons'

function fmtSaved(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function HistoryModal({ open, history, onClose, onLoad, onDelete, onClearAll }) {
  if (!open) return null
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-wide" role="dialog" aria-modal="true">
        <div className="modal-head">
          <div style={{ flex: 1 }}>
            <h2>견적 이력</h2>
            <p>저장한 견적을 불러와 다시 수정하거나 재발행할 수 있습니다. (최근 50건 · 이 브라우저에 저장)</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">
          {!history.length ? (
            <div className="empty" style={{ padding: '30px 10px' }}>
              <div className="empty-ico">
                <Icon name="file" size={24} />
              </div>
              <h3>저장된 견적이 없습니다</h3>
              <p>상단의 ‘이력 저장’을 누르면 지금 작업 중인 견적이 이 목록에 저장됩니다.</p>
            </div>
          ) : (
            <div className="history-list">
              {history.map((h) => (
                <div className="history-item" key={h.id}>
                  <div className="history-main">
                    <div className="history-title">
                      <b>{h.doc?.customer || '(수신처 없음)'}</b>
                      {h.doc?.quoteNo && <span className="badge badge-soft">{h.doc.quoteNo}</span>}
                    </div>
                    <div className="history-sub">
                      {h.doc?.site ? `${h.doc.site} · ` : ''}
                      견적일 {dateDot(h.doc?.date)} · 품목 {h.itemCount ?? 0}개 · {won(h.total ?? 0)}원
                    </div>
                    <div className="history-saved">저장 {fmtSaved(h.savedAt)}</div>
                  </div>
                  <div className="history-actions">
                    <button className="btn btn-sm btn-primary" onClick={() => onLoad(h)}>
                      불러오기
                    </button>
                    <button className="icon-btn" title="삭제" onClick={() => onDelete(h.id)}>
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="modal-foot">
          {history.length > 0 && (
            <button className="btn btn-ghost" onClick={onClearAll} style={{ marginRight: 'auto' }}>
              <Icon name="trash" size={14} /> 전체 비우기
            </button>
          )}
          <button className="btn" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
