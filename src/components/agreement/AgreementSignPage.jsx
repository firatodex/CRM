import { useState, useEffect } from 'react'
import { AgreementDocument } from './AgreementDocument'
import { SignaturePad } from './SignaturePad'
import { agreementsFn } from './agreementApi'
import './agreement.css'

const fmtIST = iso => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST'

// Public page (no login): /agree/<token>. The client reads, agrees and signs with a finger.
export default function AgreementSignPage({ token }) {
  const [state, setState] = useState({ loading: true })
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  const [sig, setSig] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)

  const load = () => agreementsFn({ action: 'view', token })
    .then(d => setState({ data: d }))
    .catch(e => setState({ error: e.message }))
  useEffect(() => { load() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    setErr(null)
    if (!agree) return setErr('Please tick the box to agree.')
    if (name.trim().length < 2) return setErr('Please type your full name.')
    if (!sig) return setErr('Please sign in the box.')
    setBusy(true)
    try {
      await agreementsFn({ action: 'sign', token, name: name.trim(), signature: sig, agree: true })
      await load()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (state.loading) return <div className="agr-page"><div className="agr-card agr-center">Loading…</div></div>
  if (state.error) return <div className="agr-page"><div className="agr-card agr-center">{state.error}</div></div>
  const d = state.data
  if (d.status === 'cancelled') return <div className="agr-page"><div className="agr-card agr-center">This agreement was withdrawn. Please contact us for the latest version.</div></div>

  return (
    <div className="agr-page">
      {d.status === 'signed' && (
        <div className="agr-banner agr-ok">✅ Signed by <b>{d.signer_name}</b> on {fmtIST(d.signed_at)}. A copy has been emailed. Thank you!</div>
      )}
      {d.status === 'expired' && <div className="agr-banner agr-warn">This link has expired. Please ask us for a new one.</div>}
      <div className="agr-card">
        <AgreementDocument content={d.content} version={d.version} />
        {d.status === 'signed' && (
          <div className="agr-signed">
            <h3 className="agr-h">Acceptance</h3>
            <img src={d.signature_png} alt="Signature" style={{ maxWidth: 260, maxHeight: 100 }} />
            <div>{d.signer_name} · {fmtIST(d.signed_at)}</div>
            <div className="agr-muted" style={{ wordBreak: 'break-all', fontSize: 11.5 }}>Document fingerprint: {d.doc_hash}</div>
            <button className="agr-btn agr-btn-light" onClick={() => window.print()}>Print / save as PDF</button>
          </div>
        )}
      </div>

      {d.status === 'open' && (
        <div className="agr-card">
          <h3 className="agr-h" style={{ marginTop: 0 }}>Agree and sign</h3>
          <label className="agr-check">
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
            <span>I have read the scope of work, commercials and terms above, and I agree to them on behalf of {d.content?.client?.company || 'my company'}.</span>
          </label>
          <label className="agr-label">Your full name</label>
          <input className="agr-input" value={name} onChange={e => setName(e.target.value)} placeholder="Full name" autoComplete="name" />
          <label className="agr-label">Your signature</label>
          <SignaturePad onChange={setSig} />
          {err && <div className="agr-error">{err}</div>}
          <button className="agr-btn" disabled={busy} onClick={submit}>{busy ? 'Signing…' : 'Agree and sign'}</button>
          <div className="agr-muted" style={{ fontSize: 11.5, marginTop: 8 }}>
            Signing records your name, signature, the time, and your device and network address. You will receive a signed PDF by email.
          </div>
        </div>
      )}
    </div>
  )
}
