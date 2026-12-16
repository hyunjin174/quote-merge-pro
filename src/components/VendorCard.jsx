import { useRef, useState } from 'react'
import { won } from '../lib/format'
import { ACCEPT } from '../lib/readQuoteFile'
import Icon from './Icons'

function NumCell({ value, onChange, placeholder = '0', className = '' }) {
  return (
    <input
      className={`cell num ${className}`}
      inputMode="decimal"
      value={value === 0 || value === '' || value == null ? '' : String(value)}
      placeholder={placeholder}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^0-9.\-]/g, '')
        onChange(raw)
      }}
      onBlur={(e) => {
        const n = Number.parseFloat(e.target.value)
        onChange(Number.isFinite(n) ? n : 0)
      }}
    />
  )
}

export default function VendorCard({
  vendor,
  index,
  total,
  computed,
  selected,
  onToggle,
  onToggleAll,
  onChange,
  onRowChange,
  onAddRow,
  onDeleteRow,
  onDuplicateRow,
  onDeleteVendor,
  onDuplicateVendor,
  onMoveVendor,
  onFile,
  onPaste
}) {
  const [over, setOver] = useState(false)
  const fileRef = useRef(null)
  const rows = vendor.rows
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const cost = computed ? computed.totals.cost : rows.reduce((a, r) => a + (Number(r.qty) || 0) * (Number(r.price) || 0), 0)

  const handleFiles = (files) => {
    const f = files && files[0]
    if (f) onFile(f)
  }

  return (
    <div
      className={`card vendor ${over ? 'drop-target' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types?.includes('Files')) {
          e.preventDefault()
          setOver(true)
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault()
          setOver(false)
          handleFiles(e.dataTransfer.files)
        }
      }}
    >
      <div className="vendor-head">
        <span className="vendor-tag" />
        <input
          className="vendor-name"
          value={vendor.name}
          placeholder={`업체 ${index + 1}`}
          onChange={(e) => onChange({ name: e.target.value })}
          aria-label="업체명"
        />
        <input
          className="vendor-process"
          value={vendor.process || ''}
          placeholder="공정 (예: 철거)"
          onChange={(e) => onChange({ process: e.target.value })}
          aria-label="공정명"
        />
        <span className="vendor-metric">
          {rows.length}개 품목 · 원가 <b>{won(cost)}</b>원
        </span>
        <div className="vendor-actions">
          <button className="icon-btn" title="위로" onClick={() => onMoveVendor(-1)} disabled={index === 0}>
            <Icon name="up" size={15} />
          </button>
          <button className="icon-btn" title="아래로" onClick={() => onMoveVendor(1)} disabled={index === total - 1}>
            <Icon name="down" size={15} />
          </button>
          <button className="icon-btn" title="이 업체 복제" onClick={onDuplicateVendor}>
            <Icon name="copy" size={15} />
          </button>
          <button className="icon-btn" title="이 업체 삭제" onClick={onDeleteVendor}>
            <Icon name="trash" size={15} />
          </button>
        </div>
      </div>

      {rows.length > 0 ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <colgroup>
              <col style={{ width: 34 }} />
              <col style={{ width: 36 }} />
              <col />
              <col style={{ width: 170 }} />
              <col style={{ width: 64 }} />
              <col style={{ width: 84 }} />
              <col style={{ width: 116 }} />
              <col style={{ width: 120 }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 62 }} />
            </colgroup>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => onToggleAll(vendor.id, e.target.checked)}
                    aria-label="전체 선택"
                  />
                </th>
                <th>No</th>
                <th>품명</th>
                <th>규격</th>
                <th>단위</th>
                <th className="num">수량</th>
                <th className="num">단가</th>
                <th className="num">금액</th>
                <th>비고</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const line = (Number(r.qty) || 0) * (Number(r.price) || 0)
                return (
                  <tr key={r.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={() => onToggle(r.id)}
                        aria-label={`${r.name || '품목'} 선택`}
                      />
                    </td>
                    <td className="col-no">{i + 1}</td>
                    <td>
                      <input
                        className="cell"
                        value={r.name}
                        placeholder="품명"
                        onChange={(e) => onRowChange(r.id, { name: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="cell"
                        value={r.spec}
                        placeholder="규격"
                        onChange={(e) => onRowChange(r.id, { spec: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="cell"
                        value={r.unit}
                        placeholder="단위"
                        onChange={(e) => onRowChange(r.id, { unit: e.target.value })}
                      />
                    </td>
                    <td>
                      <NumCell value={r.qty} onChange={(v) => onRowChange(r.id, { qty: v })} />
                    </td>
                    <td>
                      <NumCell value={r.price} onChange={(v) => onRowChange(r.id, { price: v })} />
                    </td>
                    <td className="calc">{won(line)}</td>
                    <td>
                      <input
                        className="cell"
                        value={r.note || ''}
                        placeholder="비고"
                        onChange={(e) => onRowChange(r.id, { note: e.target.value })}
                      />
                    </td>
                    <td>
                      <div className="row-tools">
                        <button className="icon-btn" title="행 복제" onClick={() => onDuplicateRow(r.id)}>
                          <Icon name="copy" size={14} />
                        </button>
                        <button className="icon-btn" title="행 삭제" onClick={() => onDeleteRow(r.id)}>
                          <Icon name="x" size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="drop" style={{ margin: 14 }}>
          <Icon name="sheet" size={18} />
          <span className="grow">이 업체의 견적 파일을 끌어다 놓거나, 직접 입력하세요.</span>
        </div>
      )}

      <div className="drop" style={{ marginTop: rows.length ? 0 : 14 }}>
        <Icon name="upload" size={16} />
        <span className="grow">견적 파일(엑셀·PDF·이미지·한글 HWP/HWPX)을 끌어다 놓기</span>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <button className="btn btn-sm" onClick={() => fileRef.current?.click()}>
          <Icon name="file" size={14} /> 파일 선택
        </button>
        <button className="btn btn-sm" onClick={onPaste}>
          <Icon name="paste" size={14} /> 붙여넣기
        </button>
        <button className="btn btn-sm" onClick={onAddRow}>
          <Icon name="plus" size={14} /> 빈 행
        </button>
      </div>
    </div>
  )
}
