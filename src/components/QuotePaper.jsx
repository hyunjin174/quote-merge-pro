import { won, dateDot, addDays, koreanMoney } from '../lib/format'

export default function QuotePaper({ computed, company, doc, pro = false }) {
  const { vendors, totals } = computed
  const validUntil = addDays(doc.date, doc.validDays)
  let no = 0

  return (
    <div className="paper" id="quote-paper">
      <div className="paper-head">
        <div className="paper-logo">
          {company.logo ? <img src={company.logo} alt="회사 로고" /> : <div className="fallback">{company.name || '회사명'}</div>}
        </div>
        <div className="paper-title">
          <h1>견 적 서</h1>
          <div className="en">QUOTATION</div>
        </div>
        <div className="paper-meta">
          <div>
            <span>견적번호</span>
            <b>{doc.quoteNo || '-'}</b>
          </div>
          <div>
            <span>견적일자</span>
            <b>{dateDot(doc.date)}</b>
          </div>
          <div>
            <span>유효기간</span>
            <b>{dateDot(validUntil)}</b>
          </div>
        </div>
      </div>

      <div className="paper-to">
        <div>
          <div className="to-line">
            <span className="lbl">수신</span>
            <b>{doc.customer || '○○ 주식회사 귀하'}</b>
          </div>
          {doc.site && (
            <div className="to-line" style={{ marginTop: 4 }}>
              <span className="lbl">현장</span>
              <span>{doc.site}</span>
            </div>
          )}
        </div>
        <div className="amount-note">
          <div style={{ color: '#6b7280', fontSize: '8.5pt' }}>합계 금액</div>
          <b>일금 {koreanMoney(totals.total)}원정</b>
          <div style={{ fontSize: '9pt', color: '#374151' }}>(₩ {won(totals.total)})</div>
        </div>
      </div>

      <table className="paper-tbl">
        <colgroup>
          <col style={{ width: '5%' }} />
          <col style={{ width: '23%' }} />
          <col style={{ width: '15%' }} />
          <col style={{ width: '6%' }} />
          <col style={{ width: '7%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>No</th>
            <th>품명</th>
            <th>규격</th>
            <th>단위</th>
            <th>수량</th>
            <th>단가</th>
            <th>공급가액</th>
            <th>세액</th>
            <th>비고</th>
          </tr>
        </thead>
        <tbody>
          {vendors.map((v) => {
            if (!v.rows.length) return null
            return [
              doc.showGroups && v.process ? (
                <tr className="group" key={`g-${v.id}`}>
                  <td colSpan={9}>■ {v.process}</td>
                </tr>
              ) : null,
              ...v.rows.map((r) => {
                no += 1
                const supply = Math.round(r.supplyLine)
                const vat = Math.round(r.vatLine)
                return (
                  <tr key={r.id}>
                    <td className="c">{no}</td>
                    <td>{r.name}</td>
                    <td>{r.spec}</td>
                    <td className="c">{r.unit}</td>
                    <td className="num">{won(r.qty)}</td>
                    <td className="num">{won(r.sellUnit)}</td>
                    <td className="num">{won(supply)}</td>
                    <td className="num">{won(vat)}</td>
                    <td style={{ color: '#6b7280', fontSize: '8pt' }}>{doc.showNotes ? r.note : ''}</td>
                  </tr>
                )
              })
            ]
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={6} style={{ textAlign: 'right' }}>
              공급가액 합계
            </td>
            <td className="num">{won(totals.supply)}</td>
            <td className="num">{won(totals.vat)}</td>
            <td />
          </tr>
          <tr>
            <td colSpan={6} style={{ textAlign: 'right' }}>
              합계 금액 (VAT 포함)
            </td>
            <td colSpan={2} className="num" style={{ textAlign: 'right', fontSize: '10pt' }}>
              {won(totals.total)}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>

      {(doc.payment || doc.note || doc.validDays) && (
        <div className="paper-note">
          {doc.payment && (
            <div className="line">
              <span className="k">결제조건</span>
              <span>{doc.payment}</span>
            </div>
          )}
          {doc.note && (
            <div className="line">
              <span className="k">특기사항</span>
              <span style={{ whiteSpace: 'pre-wrap' }}>{doc.note}</span>
            </div>
          )}
          <div className="line">
            <span className="k">유효기간</span>
            <span>
              본 견적은 {dateDot(doc.date)}부터 {dateDot(validUntil)}까지 유효합니다.
            </span>
          </div>
        </div>
      )}

      <div className="paper-foot">
        <div className="paper-supplier">
          <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
            <span className="name">{company.name || '회사명'}</span>
            {company.bizNo && <span>사업자등록번호 {company.bizNo}</span>}
          </div>
          <div className="row">
            {company.ceo && <span>대표 {company.ceo}</span>}
            {company.bizType && <span>업태 {company.bizType}</span>}
            {company.bizItem && <span>종목 {company.bizItem}</span>}
          </div>
          {company.address && <div>{company.address}</div>}
          <div className="row">
            {company.phone && <span>T. {company.phone}</span>}
            {company.email && <span>E. {company.email}</span>}
          </div>
          {company.account && <div>입금계좌 {company.account}</div>}
        </div>
        <div className="paper-stamp">
          {company.stamp ? (
            <img src={company.stamp} alt="직인" />
          ) : (
            <div className="no-stamp">
              (인)
              <br />
              직인
            </div>
          )}
        </div>
      </div>

      <div className="paper-legal">
        <span>상기와 같이 견적합니다.</span>
        <span>{company.name || ''}</span>
      </div>

      {!pro && (
        <div className="paper-brand">
          Generated by <b>견적마진 Pro</b> · hyunjin174.github.io/quote-merge-pro
        </div>
      )}
    </div>
  )
}
