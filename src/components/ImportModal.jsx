import { useEffect, useMemo, useState } from 'react'
import { FIELDS, parseDelimited, gridToImport, mapRowsToItems } from '../lib/parseTable'
import Icon from './Icons'

const EDIT_FIELDS = [
  { key: 'name', label: '품명', numeric: false, wide: true },
  { key: 'spec', label: '규격', numeric: false },
  { key: 'unit', label: '단위', numeric: false, narrow: true },
  { key: 'qty', label: '수량', numeric: true, narrow: true },
  { key: 'price', label: '단가', numeric: true },
  { key: 'note', label: '비고', numeric: false }
]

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

  // 행별로 매핑된 품목 (grid.rows 인덱스 유지 — 모달에서 직접 수정 가능)
  const rowItems = useMemo(() => {
    if (!grid) return []
    const out = []
    grid.rows.forEach((row, rowIndex) => {
      const its = mapRowsToItems([row], mapping)
      if (its.length) out.push({ rowIndex, item: its[0] })
    })
    return out
  }, [grid, mapping])
  const items = useMemo(() => rowItems.map((r) => r.item), [rowItems])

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

  const editCell = (rowIndex, field, value) => {
    const col = mapping[field]
    if (col == null) return
    setGrid((g) => {
      if (!g) return g
      const rows = g.rows.map((r, i) => {
        if (i !== rowIndex) return r
        const nr = r.slice()
        while (nr.length <= col) nr.push('')
        nr[col] = value
        return nr
      })
      return { ...g, rows }
    })
  }

  const removeRow = (rowIndex) => {
    setGrid((g) => (g ? { ...g, rows: g.rows.filter((_, i) => i !== rowIndex) } : g))
  }

  const addRow = () => {
    setGrid((g) => {
      if (!g) return g
      const width = Math.max(1, (g.headers || []).length, ...g.rows.map((r) => r.length))
      const row = Array(width).fill('')
      if (mapping.name != null) row[mapping.name] = '새 품목'
      if (mapping.qty != null) row[mapping.qty] = '1'
      if (mapping.price != null) row[mapping.price] = '0'
      return { ...g, rows: [...g.rows, row] }
    })
  }

  const hasPreview = !!grid?.previewUrl

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${hasPreview ? 'modal-wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div style={{ flex: 1 }}>
            <h2>{stage === 'input' ? '표 붙여넣기' : '가져오기 확인'}</h2>
            <p>
              {stage === 'input'
                ? '엑셀·구글시트·카톡 표를 복사해 그대로 붙여넣으세요. 탭·쉼표 구분 모두 인식합니다.'
                : `${targetLabel || '새 업체'}에 ${items.length}개 품목을 추가합니다. 추출 결과를 표에서 바로 수정할 수 있습니다.`}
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
            <div className={`import-split ${hasPreview ? 'has-preview' : ''}`}>
              {hasPreview && (
                <div className="import-preview">
                  <div className="import-preview-title">
                    <Icon name="sheet" size={13} /> 원본 이미지 미리보기
                  </div>
                  <img src={grid.previewUrl} alt="업로드한 견적서 원본" />
                </div>
              )}
              <div className="import-main">
                {grid?.warnings?.length > 0 && (
                  <div className="import-warn">
                    {grid.warnings.map((w, i) => (
                      <div key={i}>⚠ {w}</div>
                    ))}
                  </div>
                )}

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

                <div className="preview-mini edit-mini">
                  <table>
                    <thead>
                      <tr>
                        {EDIT_FIELDS.map((f) => (
                          <th key={f.key} style={f.numeric ? { textAlign: 'right' } : undefined} className={f.wide ? 'col-name' : ''}>
                            {f.label}
                            <span className="col-src">
                              {mapping[f.key] != null ? grid?.headers?.[mapping[f.key]] || `열 ${mapping[f.key] + 1}` : '컬럼 없음'}
                            </span>
                          </th>
                        ))}
                        <th style={{ width: 34 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {rowItems.slice(0, 40).map(({ rowIndex, item }) => (
                        <tr key={rowIndex}>
                          {EDIT_FIELDS.map((f) => (
                            <td key={f.key} className={`edit-cell ${f.numeric ? 'num' : ''} ${f.narrow ? 'narrow' : ''}`}>
                              {mapping[f.key] != null ? (
                                <input
                                  className="cell edit-input"
                                  inputMode={f.numeric ? 'decimal' : undefined}
                                  style={f.numeric ? { textAlign: 'right' } : undefined}
                                  value={item[f.key] === 0 || item[f.key] == null ? (f.numeric ? '' : '') : String(item[f.key])}
                                  placeholder={f.label}
                                  onChange={(e) => editCell(rowIndex, f.key, e.target.value)}
                                />
                              ) : (
                                <span className="muted-dash">—</span>
                              )}
                            </td>
                          ))}
                          <td>
                            <button className="icon-btn" title="이 행 삭제" onClick={() => removeRow(rowIndex)}>
                              <Icon name="x" size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {rowItems.length === 0 && (
                        <tr>
                          <td colSpan={EDIT_FIELDS.length + 1} style={{ color: 'var(--muted)' }}>
                            품명 컬럼을 지정해 주세요.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    {rowItems.length > 40 ? '앞 40개 행만 표시합니다. ' : ''}표 안의 값을 직접 고친 뒤 추가할 수 있습니다.
                  </span>
                  <button className="btn btn-sm" onClick={addRow}>
                    <Icon name="plus" size={13} /> 빈 행 추가
                  </button>
                </div>

                {grid?.rawText && (
                  <details className="raw-text">
                    <summary>추출 원문 텍스트 보기 ({grid.rawText.length.toLocaleString()}자)</summary>
                    <pre>{grid.rawText}</pre>
                  </details>
                )}
              </div>
            </div>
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
