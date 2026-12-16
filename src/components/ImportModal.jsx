import { useEffect, useMemo, useState } from 'react'
import { FIELDS, parseDelimited, gridToImport, mapRowsToItems } from '../lib/parseTable'
import Icon from './Icons'

export default function ImportModal({ open, initialGrid, targetLabel, onClose, onConfirm }) {
  const [stage, setStage] = useState('input')
  const [text, setText] = useState('')
  const [grid, setGrid] = useState(null)
  const [mapping, setMapping] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setText('')
    if (initialGrid) {
      setGrid(initialGrid)
      setMapping(initialGrid.mapping || {})
      setStage('map')
    } else {
      setGrid(null)
      setMapping({})
      setStage('input')
    }
  }, [open, initialGrid])

  const items = useMemo(() => (grid ? mapRowsToItems(grid.rows, mapping) : []), [grid, mapping])

  if (!open) return null

  const parseText = () => {
    const clean = text.replace(/\r\n?/g, '\n').trim()
    if (!clean) {
      setError('붙여넣은 내용이 없습니다.')
      return
    }
    const rows = parseDelimited(clean)
    if (!rows.length) {
      setError('표를 인식하지 못했습니다. 엑셀에서 복사한 내용을 그대로 붙여넣어 주세요.')
      return
    }
    const g = gridToImport(rows, '붙여넣은 표', '붙여넣기')
    setGrid(g)
    setMapping(g.mapping)
    setStage('map')
    setError('')
  }

  const confirm = () => {
    if (!items.length) {
      setError('추가할 품목이 없습니다. 컬럼 매핑을 확인해 주세요.')
      return
    }
    onConfirm(items, grid?.title)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head">
          <div style={{ flex: 1 }}>
            <h2>{stage === 'input' ? '표 붙여넣기' : '가져오기 확인'}</h2>
            <p>
              {stage === 'input'
                ? '엑셀·구글시트·카톡 표를 복사해 그대로 붙여넣으세요. 탭·쉼표 구분 모두 인식합니다.'
                : `${targetLabel || '새 업체'}에 ${items.length}개 품목을 추가합니다.`}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="modal-body">
          {stage === 'input' ? (
            <>
              <textarea
                className="paste-area"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'품명\t규격\t단위\t수량\t단가\n내부 마감재 철거\t벽체·천장\t㎡\t320\t9500\n폐기물 수집·운반\t5톤\t㎥\t85\t78000'}
                autoFocus
              />
              <p style={{ fontSize: 12, color: 'var(--muted)', margin: '10px 0 0', lineHeight: 1.6 }}>
                헤더(품명·수량·단가)가 있으면 자동으로 인식하고, 없으면 첫 열부터 순서대로 잡습니다. 다음 화면에서 직접
                바꿀 수 있습니다.
              </p>
            </>
          ) : (
            <>
              <div className="mapping-grid">
                {FIELDS.map((f) => (
                  <div key={f.key} style={{ display: 'contents' }}>
                    <label>
                      {f.label}
                      {f.required && <span style={{ color: 'var(--danger)' }}> *</span>}
                    </label>
                    <select
                      className="select sm"
                      value={mapping[f.key] ?? ''}
                      onChange={(e) =>
                        setMapping((m) => ({ ...m, [f.key]: e.target.value === '' ? null : Number(e.target.value) }))
                      }
                    >
                      <option value="">(없음)</option>
                      {(grid?.headers || []).map((h, j) => (
                        <option key={j} value={j}>
                          {h || `열 ${j + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14, flexWrap: 'wrap' }}>
                <span className="badge badge-soft">
                  <Icon name="grid" size={12} /> {grid?.sourceLabel || ''}
                </span>
                <span className="badge badge-soft">{grid?.rows?.length || 0}개 행 인식</span>
                <span className="badge badge-money">
                  <Icon name="check" size={12} stroke={3} /> {items.length}개 품목 추가 예정
                </span>
              </div>

              <div className="preview-mini">
                <table>
                  <thead>
                    <tr>
                      <th>품명</th>
                      <th>규격</th>
                      <th>단위</th>
                      <th style={{ textAlign: 'right' }}>수량</th>
                      <th style={{ textAlign: 'right' }}>단가</th>
                      <th>비고</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.slice(0, 8).map((it) => (
                      <tr key={it.id}>
                        <td>{it.name}</td>
                        <td>{it.spec}</td>
                        <td>{it.unit}</td>
                        <td style={{ textAlign: 'right' }}>{it.qty}</td>
                        <td style={{ textAlign: 'right' }}>{it.price.toLocaleString('ko-KR')}</td>
                        <td>{it.note}</td>
                      </tr>
                    ))}
                    {items.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ color: 'var(--muted)' }}>
                          품명 컬럼을 지정해 주세요.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {error && <p style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 10 }}>{error}</p>}
        </div>

        <div className="modal-foot">
          {stage === 'map' && (
            <button className="btn btn-ghost" onClick={() => setStage('input')} style={{ marginRight: 'auto' }}>
              <Icon name="back" size={15} /> 다시 고르기
            </button>
          )}
          <button className="btn" onClick={onClose}>
            취소
          </button>
          {stage === 'input' ? (
            <button className="btn btn-primary" onClick={parseText} disabled={!text.trim()}>
              표 인식하기 <Icon name="arrow" size={15} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={confirm} disabled={!items.length}>
              {items.length}개 품목 추가
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
