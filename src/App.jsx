import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from './components/Icons'
import Stepper from './components/Stepper'
import SummaryBar from './components/SummaryBar'
import VendorCard from './components/VendorCard'
import MarginControls from './components/MarginControls'
import CalcPreview from './components/CalcPreview'
import QuotePaper from './components/QuotePaper'
import PaperPreview from './components/PaperPreview'
import DocPanel from './components/DocPanel'
import ImportModal from './components/ImportModal'
import ProModal from './components/ProModal'
import { computeQuote, itemCount } from './lib/quote'
import { uid, todayISO, won } from './lib/format'
import { readSpreadsheet } from './lib/parseTable'
import { sampleVendors } from './lib/sample'
import { exportCustomerQuote, exportInternalSheet } from './lib/exportXlsx'

const KEYS = {
  company: 'qmp.company.v1',
  settings: 'qmp.settings.v1',
  vendors: 'qmp.vendors.v1',
  doc: 'qmp.doc.v1'
}

const DEFAULT_SETTINGS = { globalMargin: 15, roundingUnit: 1, roundingMode: 'floor', vatMode: 'exclusive' }
const DEFAULT_COMPANY = {
  name: '',
  bizNo: '',
  ceo: '',
  bizType: '',
  bizItem: '',
  address: '',
  phone: '',
  email: '',
  account: '',
  logo: '',
  stamp: ''
}

const makeQuoteNo = () => `Q-${todayISO().replace(/-/g, '')}-01`

const DEFAULT_DOC = () => ({
  customer: '',
  site: '',
  date: todayISO(),
  validDays: 30,
  note: '',
  payment: '',
  quoteNo: makeQuoteNo(),
  showGroups: true,
  showNotes: true
})

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const v = JSON.parse(raw)
    if (v == null) return fallback
    return Array.isArray(fallback) ? v : { ...fallback, ...v }
  } catch {
    return fallback
  }
}

function newVendor(name = '', process = '') {
  return { id: uid('v'), name, process, marginMode: 'inherit', marginValue: 0, rows: [] }
}

function newRow() {
  return { id: uid('r'), name: '', spec: '', unit: '', qty: 1, price: 0, note: '', marginMode: 'inherit', marginValue: 0 }
}

export default function App() {
  const [step, setStep] = useState(1)
  const [vendors, setVendors] = useState(() => load(KEYS.vendors, []))
  const [settings, setSettings] = useState(() => load(KEYS.settings, DEFAULT_SETTINGS))
  const [company, setCompany] = useState(() => load(KEYS.company, DEFAULT_COMPANY))
  const [doc, setDoc] = useState(() => load(KEYS.doc, DEFAULT_DOC()))
  const [sel, setSel] = useState(() => new Set())
  const [toast, setToast] = useState('')
  const [importState, setImportState] = useState({ open: false, grid: null, targetVendorId: null })
  const [proOpen, setProOpen] = useState(false)
  const toastTimer = useRef(null)
  const fileInputRef = useRef(null)

  const notify = (msg) => {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2600)
  }

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.vendors, JSON.stringify(vendors))
    } catch {
      notify('저장 공간이 가득 찼습니다. 직인 이미지 용량을 줄여 주세요.')
    }
  }, [vendors])

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.settings, JSON.stringify(settings))
    } catch {}
  }, [settings])

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.company, JSON.stringify(company))
    } catch {
      notify('회사 정보가 너무 큽니다. 이미지를 다시 올려 주세요.')
    }
  }, [company])

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.doc, JSON.stringify(doc))
    } catch {}
  }, [doc])

  useEffect(() => {
    if (!doc.quoteNo) setDoc((d) => ({ ...d, quoteNo: makeQuoteNo() }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const computed = useMemo(() => computeQuote(vendors, settings), [vendors, settings])
  const count = itemCount(vendors)

  /* ---------- vendor actions ---------- */
  const addVendor = (name = '', process = '') => {
    const v = newVendor(name || `업체 ${vendors.length + 1}`, process)
    setVendors((vs) => [...vs, v])
    return v
  }

  const updateVendor = (id, patch) => setVendors((vs) => vs.map((v) => (v.id === id ? { ...v, ...patch } : v)))

  const deleteVendor = (id) => {
    const v = vendors.find((x) => x.id === id)
    if (v && v.rows.length && !window.confirm(`'${v.name}' 업체와 ${v.rows.length}개 품목을 삭제할까요?`)) return
    setVendors((vs) => vs.filter((x) => x.id !== id))
  }

  const duplicateVendor = (id) => {
    setVendors((vs) => {
      const idx = vs.findIndex((v) => v.id === id)
      if (idx < 0) return vs
      const src = vs[idx]
      const copy = {
        ...src,
        id: uid('v'),
        name: `${src.name} (복사)`,
        rows: src.rows.map((r) => ({ ...r, id: uid('r') }))
      }
      const next = [...vs]
      next.splice(idx + 1, 0, copy)
      return next
    })
  }

  const moveVendor = (id, dir) => {
    setVendors((vs) => {
      const idx = vs.findIndex((v) => v.id === id)
      const target = idx + dir
      if (idx < 0 || target < 0 || target >= vs.length) return vs
      const next = [...vs]
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  const addRow = (vid) =>
    setVendors((vs) => vs.map((v) => (v.id === vid ? { ...v, rows: [...v.rows, newRow()] } : v)))

  const updateRow = (vid, rid, patch) =>
    setVendors((vs) =>
      vs.map((v) =>
        v.id === vid ? { ...v, rows: v.rows.map((r) => (r.id === rid ? { ...r, ...patch } : r)) } : v
      )
    )

  const deleteRow = (vid, rid) =>
    setVendors((vs) => vs.map((v) => (v.id === vid ? { ...v, rows: v.rows.filter((r) => r.id !== rid) } : v)))

  const duplicateRow = (vid, rid) =>
    setVendors((vs) =>
      vs.map((v) => {
        if (v.id !== vid) return v
        const idx = v.rows.findIndex((r) => r.id === rid)
        if (idx < 0) return v
        const next = [...v.rows]
        next.splice(idx + 1, 0, { ...v.rows[idx], id: uid('r') })
        return { ...v, rows: next }
      })
    )

  /* ---------- selection ---------- */
  const toggleSel = (rid) =>
    setSel((s) => {
      const n = new Set(s)
      if (n.has(rid)) n.delete(rid)
      else n.add(rid)
      return n
    })

  const toggleAll = (vid, checked) =>
    setSel((s) => {
      const n = new Set(s)
      const v = vendors.find((x) => x.id === vid)
      v?.rows.forEach((r) => (checked ? n.add(r.id) : n.delete(r.id)))
      return n
    })

  const moveSelected = (target) => {
    if (!sel.size) return
    setVendors((vs) => {
      const moving = []
      const cleaned = vs.map((v) => ({
        ...v,
        rows: v.rows.filter((r) => {
          if (sel.has(r.id)) {
            moving.push(r)
            return false
          }
          return true
        })
      }))
      if (target === '__new') {
        return [...cleaned, { ...newVendor(`업체 ${cleaned.length + 1}`), rows: moving }]
      }
      return cleaned.map((v) => (v.id === target ? { ...v, rows: [...v.rows, ...moving] } : v))
    })
    notify(`선택한 ${sel.size}개 품목을 이동했습니다.`)
    setSel(new Set())
  }

  const deleteSelected = () => {
    if (!sel.size) return
    if (!window.confirm(`선택한 ${sel.size}개 품목을 삭제할까요?`)) return
    setVendors((vs) => vs.map((v) => ({ ...v, rows: v.rows.filter((r) => !sel.has(r.id)) })))
    setSel(new Set())
  }

  /* ---------- import ---------- */
  const openFile = async (file, targetVendorId = null) => {
    try {
      const grid = await readSpreadsheet(file)
      if (!grid.rows.length) {
        notify('파일에서 표를 찾지 못했습니다. 다른 파일을 시도해 주세요.')
        return
      }
      setImportState({ open: true, grid, targetVendorId })
    } catch (e) {
      notify('파일을 읽지 못했습니다. .xlsx · .xls · .csv 파일인지 확인해 주세요.')
    }
  }

  const confirmImport = (items, title) => {
    const target = importState.targetVendorId
    if (target) {
      setVendors((vs) => vs.map((v) => (v.id === target ? { ...v, rows: [...v.rows, ...items] } : v)))
    } else {
      const v = newVendor(title && title.length < 40 ? title : `업체 ${vendors.length + 1}`, '')
      setVendors((vs) => [...vs, { ...v, rows: items }])
    }
    setImportState({ open: false, grid: null, targetVendorId: null })
    notify(`${items.length}개 품목을 추가했습니다.`)
  }

  const loadSample = () => {
    if (count > 0 && !window.confirm('지금 작업 중인 내용을 지우고 샘플 3개 업체로 바꿀까요?')) return
    setVendors(sampleVendors())
    setSettings((s) => ({ ...s, globalMargin: s.globalMargin ?? 15 }))
    notify('철거·원상복구 샘플 3개 업체를 불러왔습니다.')
  }

  const resetAll = () => {
    if (!window.confirm('취합한 견적과 설정을 모두 지울까요? (회사 정보는 유지됩니다)')) return
    setVendors([])
    setSel(new Set())
    notify('작업을 초기화했습니다.')
  }

  /* ---------- exports ---------- */
  const doPrint = () => {
    const prev = document.title
    document.title = `견적서_${doc.customer || '고객'}_${(doc.date || '').replace(/-/g, '')}`
    let restored = false
    const restore = () => {
      if (restored) return
      restored = true
      setTimeout(() => {
        document.title = prev
      }, 1500)
      window.removeEventListener('afterprint', restore)
    }
    window.addEventListener('afterprint', restore)
    setTimeout(restore, 60000)
    window.print()
  }

  const doCustomerXlsx = () => {
    try {
      exportCustomerQuote(computed, company, doc)
      notify('고객용 견적서 엑셀을 내려받았습니다.')
    } catch (e) {
      notify('엑셀 생성 중 문제가 발생했습니다.')
    }
  }

  const doInternalXlsx = () => {
    try {
      exportInternalSheet(computed, company, doc)
      notify('내부용 원가·마진 대조표를 내려받았습니다.')
    } catch (e) {
      notify('엑셀 생성 중 문제가 발생했습니다.')
    }
  }

  const startStep = (n) => {
    if (n > 1 && count === 0) {
      notify('먼저 하청 견적을 추가해 주세요.')
      return
    }
    setStep(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app">
      <header className="topbar no-print">
        <div className="container topbar-inner">
          <div className="brand">
            <div className="brand-mark">
              <Icon name="file" size={18} stroke={2} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="brand-name">견적서 통합 변환기</div>
              <div className="brand-sub">하청 견적 취합 → 마진 → 우리 회사 견적서</div>
            </div>
          </div>
          <span className="badge badge-free">
            <Icon name="bolt" size={11} /> 무료 체험
          </span>
          <div className="spacer" />
          <button className="btn btn-sm" onClick={() => setProOpen(true)}>
            <Icon name="sparkle" size={14} /> Pro 안내
          </button>
          <button className="btn btn-sm btn-ghost" onClick={loadSample} title="샘플 견적 3개 업체 불러오기">
            <Icon name="grid" size={14} /> 샘플
          </button>
        </div>
      </header>

      <Stepper step={step} setStep={startStep} summary={{ vendors: vendors.length, items: count }} />

      <main className="container">
        {step === 1 && (
          <>
            {vendors.length === 0 && (
              <section className="hero no-print">
                <div className="hero-grid">
                  <div>
                    <span className="badge badge-pro" style={{ background: 'rgba(255,255,255,.12)', color: '#dbeafe' }}>
                      <Icon name="sparkle" size={11} /> 철거 · 시공 · 설비 현업용
                    </span>
                    <h1>
                      하청 견적서 여러 장,
                      <br />
                      한 번에 붙여 우리 회사 견적서로
                    </h1>
                    <p>
                      업체별 엑셀·카톡 표를 그대로 붙여넣으면 품목이 자동 정리됩니다. 마진율·단수·부가세만 정하면 고객
                      제출용 견적서(PDF·엑셀)까지 3분 안에 완성됩니다. 설치 없이 브라우저에서만 동작하고, 어떤 자료도
                      서버로 전송되지 않습니다.
                    </p>
                    <div className="hero-actions">
                      <button className="btn btn-primary" onClick={loadSample}>
                        <Icon name="bolt" size={16} /> 샘플 견적 불러오기
                      </button>
                      <button className="btn" onClick={() => fileInputRef.current?.click()}>
                        <Icon name="upload" size={16} /> 엑셀 올리기
                      </button>
                    </div>
                    <div className="hero-points">
                      <span className="hero-point">
                        <Icon name="shield" size={13} /> 원가·마진은 고객용에 노출 안 됨
                      </span>
                      <span className="hero-point">
                        <Icon name="check" size={13} /> 회사 정보·직인 자동 저장
                      </span>
                      <span className="hero-point">
                        <Icon name="download" size={13} /> PDF · 엑셀 즉시 다운로드
                      </span>
                    </div>
                  </div>
                  <div className="hero-preview">
                    <div className="hp-head">
                      <span>내부 정산 요약</span>
                      <span style={{ color: '#6ee7b7' }}>● LIVE</span>
                    </div>
                    <div className="hp-row">
                      <span>총 원가 (하청 3곳)</span>
                      <strong>24,652,000</strong>
                    </div>
                    <div className="hp-row">
                      <span>적용 마진</span>
                      <strong>15%</strong>
                    </div>
                    <div className="hp-row">
                      <span>총 마진액</span>
                      <strong style={{ color: '#6ee7b7' }}>+3,697,800</strong>
                    </div>
                    <div className="hp-row">
                      <span>부가세 (별도)</span>
                      <strong>2,834,980</strong>
                    </div>
                    <div className="hp-total">
                      <span>최종 고객 견적가</span>
                      <strong>31,184,780원</strong>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {vendors.length === 0 ? (
              <div className="card">
                <div className="empty">
                  <div className="empty-ico">
                    <Icon name="sheet" size={26} />
                  </div>
                  <h3>취합할 하청 견적을 추가하세요</h3>
                  <p>
                    엑셀 파일을 올리거나, 엑셀·카톡 표를 복사해 붙여넣으면 품명·규격·수량·단가를 자동으로 인식합니다.
                    업체마다 따로 추가하면 원가와 마진이 자동으로 정리됩니다.
                  </p>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" onClick={loadSample}>
                      <Icon name="bolt" size={16} /> 샘플로 1분 만에 해보기
                    </button>
                    <button className="btn" onClick={() => fileInputRef.current?.click()}>
                      <Icon name="upload" size={16} /> 엑셀 파일 추가
                    </button>
                    <button
                      className="btn"
                      onClick={() => setImportState({ open: true, grid: null, targetVendorId: null })}
                    >
                      <Icon name="paste" size={16} /> 표 붙여넣기
                    </button>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                      gap: 12,
                      marginTop: 30,
                      textAlign: 'left'
                    }}
                  >
                    {[
                      ['1', '업체별로 견적 취합', '엑셀·CSV·붙여넣기. 자동 컬럼 인식 후 직접 수정'],
                      ['2', '마진·단수·부가세', '전체 15% 또는 업체·품목별 개별 마진'],
                      ['3', '견적서 발행', '우리 회사 양식 PDF·엑셀, 원가 정보는 자동 숨김']
                    ].map(([n, t, d]) => (
                      <div key={n} style={{ padding: 12, borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand)' }}>STEP {n}</div>
                        <div style={{ fontWeight: 700, margin: '2px 0 3px' }}>{t}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.5 }}>{d}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="toolbar">
                  <button className="btn btn-primary" onClick={() => addVendor()}>
                    <Icon name="plus" size={15} /> 업체 추가
                  </button>
                  <button className="btn" onClick={() => fileInputRef.current?.click()}>
                    <Icon name="upload" size={15} /> 엑셀로 업체 추가
                  </button>
                  <button
                    className="btn"
                    onClick={() => setImportState({ open: true, grid: null, targetVendorId: null })}
                  >
                    <Icon name="paste" size={15} /> 붙여넣기
                  </button>
                  <div className="grow" />
                  <span className="toolbar-note">
                    {vendors.length}개 업체 · {count}개 품목
                  </span>
                  <button className="btn btn-sm btn-ghost" onClick={loadSample}>
                    <Icon name="bolt" size={14} /> 샘플
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={resetAll}>
                    <Icon name="trash" size={14} /> 초기화
                  </button>
                </div>

                {sel.size > 0 && (
                  <div
                    className="card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 14px',
                      marginBottom: 14,
                      background: 'var(--brand-50)',
                      borderColor: '#d7e0ff'
                    }}
                  >
                    <span style={{ fontWeight: 700, color: 'var(--brand-dark)', fontSize: 13 }}>{sel.size}개 선택</span>
                    <select
                      className="select sm"
                      style={{ width: 190 }}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) moveSelected(e.target.value)
                      }}
                    >
                      <option value="">다른 업체 그룹으로 이동…</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                      <option value="__new">+ 새 업체 그룹 만들기</option>
                    </select>
                    <button className="btn btn-sm btn-danger" onClick={deleteSelected}>
                      <Icon name="trash" size={14} /> 선택 삭제
                    </button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setSel(new Set())}>
                      선택 해제
                    </button>
                  </div>
                )}

                {computed.vendors.map((v, i) => (
                  <VendorCard
                    key={v.id}
                    vendor={v}
                    index={i}
                    total={computed.vendors.length}
                    computed={v}
                    selected={sel}
                    onToggle={toggleSel}
                    onToggleAll={toggleAll}
                    onChange={(patch) => updateVendor(v.id, patch)}
                    onRowChange={(rid, patch) => updateRow(v.id, rid, patch)}
                    onAddRow={() => addRow(v.id)}
                    onDeleteRow={(rid) => deleteRow(v.id, rid)}
                    onDuplicateRow={(rid) => duplicateRow(v.id, rid)}
                    onDeleteVendor={() => deleteVendor(v.id)}
                    onDuplicateVendor={() => duplicateVendor(v.id)}
                    onMoveVendor={(dir) => moveVendor(v.id, dir)}
                    onFile={(file) => openFile(file, v.id)}
                    onPaste={() => setImportState({ open: true, grid: null, targetVendorId: v.id })}
                  />
                ))}

                <button
                  className="btn"
                  style={{ width: '100%', height: 46, marginTop: 14, borderStyle: 'dashed' }}
                  onClick={() => addVendor()}
                >
                  <Icon name="plus" size={16} /> 업체 추가하기
                </button>
              </>
            )}
          </>
        )}

        {step === 2 && (
          <div className="split" style={{ marginTop: 16 }}>
            <div className="sticky-panel">
              <MarginControls
                settings={settings}
                setSettings={setSettings}
                vendors={computed.vendors}
                onChangeVendor={updateVendor}
              />
            </div>
            <div>
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                  <div className="stat cost">
                    <div className="k">원가 합계</div>
                    <div className="v">{won(computed.totals.cost)}</div>
                  </div>
                  <div className="stat accent">
                    <div className="k">마진액</div>
                    <div className="v">{won(computed.totals.margin)}</div>
                  </div>
                  <div className="stat">
                    <div className="k">평균 마진율</div>
                    <div className="v">{computed.totals.marginPct.toFixed(1)}%</div>
                  </div>
                  <div className="stat">
                    <div className="k">최종 견적가</div>
                    <div className="v">{won(computed.totals.total)}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="meter" title="원가 대비 마진 비중">
                      <i className="costpart" style={{ width: `${Math.min(100, computed.totals.costPct)}%` }} />
                      <i className="marginpart" style={{ width: `${Math.max(0, 100 - computed.totals.costPct)}%` }} />
                    </div>
                    <div className="legend">
                      <span>
                        <i className="dot" style={{ background: '#f79009' }} /> 원가 {computed.totals.costPct.toFixed(1)}%
                      </span>
                      <span>
                        <i className="dot" style={{ background: '#12b76a' }} /> 마진{' '}
                        {(100 - computed.totals.costPct).toFixed(1)}%
                      </span>
                      <span style={{ marginLeft: 'auto' }}>
                        부가세 {settings.vatMode === 'inclusive' ? '포함' : '별도'} · {won(computed.totals.vat)}원
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <CalcPreview
                vendors={computed.vendors}
                totals={computed.totals}
                onRowChange={(vid, rid, patch) => updateRow(vid, rid, patch)}
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="doc-layout" style={{ marginTop: 16 }}>
            <div className="no-print">
              <DocPanel company={company} setCompany={setCompany} doc={doc} setDoc={setDoc} onToast={notify} />
            </div>
            <div>
              <div className="paper-toolbar no-print">
                <button className="btn btn-primary" onClick={doPrint}>
                  <Icon name="print" size={15} /> 인쇄 · PDF 저장
                </button>
                <button className="btn" onClick={doCustomerXlsx}>
                  <Icon name="download" size={15} /> 고객용 엑셀
                </button>
                <button className="btn" onClick={doInternalXlsx}>
                  <Icon name="lock" size={15} /> 내부용 대조표 (원가·마진)
                </button>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--muted)' }}>
                  A4 · 인쇄 대화상자에서 ‘PDF로 저장’을 선택하세요
                </span>
              </div>
              <PaperPreview>
                <QuotePaper computed={computed} company={company} doc={doc} />
              </PaperPreview>
            </div>
          </div>
        )}

        <footer className="footer no-print">
          <span>
            <b style={{ color: 'var(--ink-2)' }}>견적서 통합 변환기</b> · 무료 베타
          </span>
          <span className="sep" />
          <span>
            <Icon name="shield" size={13} style={{ verticalAlign: '-2px' }} /> 모든 계산은 브라우저에서 처리되며 견적
            자료가 서버로 전송되지 않습니다.
          </span>
          <span className="sep" />
          <span>회사 정보는 이 브라우저(localStorage)에만 저장됩니다.</span>
        </footer>
      </main>

      <SummaryBar
        totals={computed.totals}
        step={step}
        setStep={startStep}
        itemCount={count}
      />

      <ImportModal
        open={importState.open}
        initialGrid={importState.grid}
        targetLabel={
          importState.targetVendorId
            ? vendors.find((v) => v.id === importState.targetVendorId)?.name || ''
            : '새 업체'
        }
        onClose={() => setImportState({ open: false, grid: null, targetVendorId: null })}
        onConfirm={confirmImport}
      />

      <ProModal open={proOpen} onClose={() => setProOpen(false)} />

      {toast && (
        <div className="toast">
          <Icon name="check" size={15} stroke={3} />
          {toast}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.txt"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) openFile(f, null)
        }}
      />
    </div>
  )
}
