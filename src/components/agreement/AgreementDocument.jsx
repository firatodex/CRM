// The agreement as the client reads it. Used by the public signing page and the CRM preview.
const fmtDate = d => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

export function AgreementDocument({ content: c, version }) {
  if (!c) return null
  const co = c.company || {}, cl = c.client || {}
  const H = ({ children }) => <h3 className="agr-h">{children}</h3>
  const List = ({ items }) => <ul className="agr-list">{(items || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
  return (
    <div className="agr-doc">
      <div className="agr-company">{co.name}</div>
      <div className="agr-muted">{[co.address, co.gstin && `GSTIN ${co.gstin}`, co.phone, co.email, co.website].filter(Boolean).join(' · ')}</div>
      <h2 className="agr-title">{c.title}{version ? ` (v${version})` : ''}</h2>
      <div className="agr-muted">Prepared on {fmtDate(c.prepared_on)}</div>

      <H>Client</H>
      <div className="agr-block">
        {cl.company && <div><b>{cl.company}</b></div>}
        {cl.name && <div>Contact: {cl.name}</div>}
        {cl.phone && <div>Phone: {cl.phone}</div>}
        {cl.email && <div>Email: {cl.email}</div>}
        {cl.gstin && <div>GSTIN: {cl.gstin}</div>}
        {cl.address && <div>Address: {cl.address}</div>}
      </div>

      <H>What {co.name || 'Dyzen'} provides{c.product ? ` — ${c.product}` : ''}</H>
      <List items={c.provides} />
      <H>What the client provides</H>
      <List items={c.client_duties} />
      <H>Delivery and support</H>
      <List items={[
        `Go-live target: ${fmtDate(c.go_live_date)}`,
        `Changes window after delivery: ${c.changes_days ?? 30} days`,
        `Support period after delivery: ${c.support_days ?? 90} days`,
      ]} />
      <H>Commercials</H>
      <table className="agr-table"><tbody>
        {(c.commercials || []).map((r, i) => <tr key={i}><td>{r.label}</td><td>{r.value}</td></tr>)}
      </tbody></table>
      {c.notes && (<><H>Notes</H><div className="agr-block" style={{ whiteSpace: 'pre-wrap' }}>{c.notes}</div></>)}
      <H>Terms and conditions (version {c.terms?.version ?? '—'})</H>
      <div className="agr-terms">{c.terms?.text}</div>
    </div>
  )
}
