import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../supabase'
import { todayStr } from '../../utils'
import {
  buildAgreementContent, contentToForm, formToContent, agreementProblems, agreementStage,
  agreementWhatsApp, templateFor, commercialsFromDeal, commercialsToText,
} from '../../utils/agreement'
import { AgreementDocument } from './AgreementDocument'
import { agreementsFn } from './agreementApi'
import './agreement.css'

const STAGE_COLOR = { Draft: 'var(--text-light)', Sent: 'var(--blue)', Opened: 'var(--navy-hover)', Signed: 'var(--success)', Expired: 'var(--warning)', Cancelled: 'var(--text-muted)' }
const fmt = iso => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')

// Lead screen tab: build the scope + terms, send for signing, follow its status.
export function AgreementTab({ client }) {
  const [rows, setRows] = useState(null)
  const [deal, setDeal] = useState(null)
  const [settings, setSettings] = useState(null)
  const [err, setErr] = useState(null)

  const load = useCallback(async () => {
    const [a, d, s] = await Promise.all([
      supabase.from('agreements').select('*').eq('client_id', client.id).order('version', { ascending: false }),
      supabase.from('deals').select('*').eq('client_id', client.id).order('created_at', { ascending: false }).limit(1),
      supabase.from('app_settings').select('key, value'),
    ])
    const e = a.error || d.error || s.error
    if (e) return setErr(e.message)
    const o = {}; (s.data || []).forEach(r => { o[r.key] = r.value })
    setRows(a.data || []); setDeal(d.data?.[0] || null); setSettings(o)
  }, [client.id])
  useEffect(() => { load() }, [load])

  if (err) return <div style={{ fontSize: 12.5, color: 'var(--error)' }}>Couldn’t load agreements: {err}</div>
  if (!rows) return <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Loading…</div>

  const current = rows.find(r => r.status !== 'cancelled') || null
  const createNew = async (fromContent = null) => {
    setErr(null)
    const version = (rows[0]?.version || 0) + 1
    const today = todayStr()
    const content = fromContent
      ? formToContent({ form: contentToForm(fromContent), client, deal, settings, today })
      : buildAgreementContent({ client, deal, settings, today })
    const { error } = await supabase.from('agreements').insert({ client_id: client.id, deal_id: deal?.id || null, version, content })
    if (error) return setErr(error.message)
    load()
  }
  const cancel = async (a, andCopy) => {
    if (!window.confirm(andCopy ? 'Withdraw this version and start a new one from it?' : 'Withdraw this agreement? The client’s link will stop working.')) return
    const { error } = await supabase.from('agreements').update({ status: 'cancelled' }).eq('id', a.id)
    if (error) return setErr(error.message)
    if (andCopy) await createNew(a.content); else load()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', paddingRight: 2 }}>
      {!current && (
        <div style={{ fontSize: 12.5, color: 'var(--text-light)', lineHeight: 1.5 }}>
          Scope of work, commercials and terms for the client to read and sign on their phone.
          {!deal && <> Save a payment plan first to fill in the commercials automatically.</>}
          <div><button className="btn btn-primary btn-sm" style={{ marginTop: 8 }} onClick={() => createNew()}>+ New agreement</button></div>
        </div>
      )}
      {current?.status === 'draft' && <DraftEditor key={current.id} a={current} client={client} deal={deal} settings={settings} onChanged={load} onCancel={() => cancel(current, false)} />}
      {current && current.status !== 'draft' && <SentView a={current} client={client} settings={settings} onChanged={load} onCancel={cancel} onNewVersion={() => createNew(current.content)} />}

      {rows.filter(r => r !== current).length > 0 && (
        <div style={{ fontSize: 12, color: 'var(--text-light)' }}>
          <div style={{ fontWeight: 600, margin: '6px 0 2px' }}>Earlier versions</div>
          {rows.filter(r => r !== current).map(r => (
            <div key={r.id}>v{r.version} · {agreementStage(r)} · {fmt(r.signed_at || r.sent_at || r.created_at)}</div>
          ))}
        </div>
      )}
    </div>
  )
}

const Row = ({ children }) => <div className="field-row">{children}</div>
const F = ({ label, children }) => <div className="field"><label>{label}</label>{children}</div>

function Chip({ stage }) {
  return <span style={{ fontSize: 11.5, fontWeight: 700, color: '#fff', background: STAGE_COLOR[stage], borderRadius: 999, padding: '2px 8px' }}>{stage}</span>
}

function DraftEditor({ a, client, deal, settings, onChanged, onCancel }) {
  const [f, setF] = useState(() => contentToForm(a.content))
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(null)
  const [sent, setSent] = useState(null)
  const set = (k, v) => setF(p => ({ ...p, [k]: v }))
  const content = formToContent({ form: f, client, deal, settings, today: todayStr() })
  const problems = agreementProblems(content)

  const save = async () => {
    const { error } = await supabase.from('agreements').update({ content, deal_id: deal?.id || a.deal_id }).eq('id', a.id)
    if (error) throw error
  }
  const run = async (what, fn) => { setBusy(what); setMsg(null); try { await fn() } catch (e) { setMsg(e.message) } finally { setBusy(null) } }
  const onSave = () => run('save', async () => { await save(); setMsg('Draft saved ✓') })
  const onSend = () => run('send', async () => {
    if (problems.length) throw new Error('Missing: ' + problems.join(', '))
    if (!window.confirm('Send this agreement? After sending it can no longer be edited (you can withdraw it and make a new version).')) return
    await save()
    const r = await agreementsFn({ action: 'send', agreement_id: a.id, base_url: window.location.origin })
    setSent(r)
  })
  const fillTemplate = () => {
    const t = templateFor(settings?.product_templates, f.product)
    if (!t) return setMsg(`No template matches "${f.product}". Add one in Settings.`)
    setF(p => ({ ...p, provides: t.provides.join('\n'), client_duties: t.client_duties.join('\n') }))
  }
  const fillCommercials = () => deal ? set('commercials', commercialsToText(commercialsFromDeal(deal))) : setMsg('No payment plan saved for this client yet.')

  if (sent) return <SentNotice r={sent} client={client} content={content} settings={settings} onDone={onChanged} />

  const inp = (k, ph, type = 'text') => <input type={type} value={f[k] ?? ''} onChange={e => set(k, e.target.value)} placeholder={ph} />
  const ta = (k, rows, ph) => <textarea rows={rows} value={f[k]} onChange={e => set(k, e.target.value)} placeholder={ph}
    style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 12.5, padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <b style={{ fontSize: 13 }}>Agreement v{a.version}</b><Chip stage="Draft" />
        <span style={{ flex: 1 }} />
        <button className="btn btn-secondary btn-sm" onClick={() => setPreview(p => !p)}>{preview ? 'Edit' : 'Preview'}</button>
      </div>
      {preview ? (
        <div className="agr-card" style={{ margin: 0, padding: 14, boxShadow: 'none', border: '1px solid var(--border-light)' }}><AgreementDocument content={content} version={a.version} /></div>
      ) : (
        <>
          <div className="section-label">Client</div>
          <Row>{[<F key="1" label="Company">{inp('client_company')}</F>, <F key="2" label="Contact person">{inp('client_name')}</F>]}</Row>
          <Row>{[<F key="1" label="Phone (WhatsApp)">{inp('client_phone')}</F>, <F key="2" label="Email">{inp('client_email', 'for the link and signed copy')}</F>]}</Row>
          <Row>{[<F key="1" label="GSTIN">{inp('client_gstin')}</F>, <F key="2" label="Address">{inp('client_address')}</F>]}</Row>
          <div className="section-label">Scope</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}><F label={'Product'}>{inp('product')}</F></div>
            <button className="btn btn-secondary btn-sm" style={{ marginBottom: 12 }} onClick={fillTemplate}>Fill from template</button>
          </div>
          <F label={'What Dyzen provides (one per line)'}>{ta('provides', 6)}</F>
          <F label={'What the client provides (one per line)'}>{ta('client_duties', 5)}</F>
          <Row>{[<F key="1" label="Go-live target">{inp('go_live_date', '', 'date')}</F>, <F key="2" label="Changes window (days)">{inp('changes_days', '', 'number')}</F>, <F key="3" label="Support (days)">{inp('support_days', '', 'number')}</F>]}</Row>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="section-label" style={{ flex: 1 }}>Commercials</div>
            <button className="btn btn-secondary btn-sm" onClick={fillCommercials}>Refresh from payment plan</button>
          </div>
          {ta('commercials', 4, 'Label: value — one per line')}
          <F label={'Notes (optional)'}>{ta('notes', 2, 'Anything specific promised to this client')}</F>
          <div style={{ fontSize: 11.5, color: 'var(--text-light)' }}>Terms: version {content.terms.version} from Settings.</div>
        </>
      )}
      {problems.length > 0 && <div style={{ fontSize: 12, color: 'var(--warning)' }}>Before sending, fill in: {problems.join(', ')}</div>}
      {msg && <div style={{ fontSize: 12.5 }}>{msg}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={onSave}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>
        <button className="btn btn-primary btn-sm" disabled={!!busy || problems.length > 0} onClick={onSend}>{busy === 'send' ? 'Sending…' : 'Send for signing'}</button>
        <span style={{ flex: 1 }} />
        <button className="btn btn-secondary btn-sm" onClick={onCancel}>Discard</button>
      </div>
    </div>
  )
}

function ShareButtons({ link, client, content, settings, days }) {
  const [copied, setCopied] = useState(false)
  const wa = agreementWhatsApp(content?.client?.phone || client.phone, {
    link, clientName: content?.client?.name || client.name, companyName: settings?.company?.name, days,
  })
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {wa && <a className="btn btn-whatsapp btn-sm" href={wa} target="_blank" rel="noreferrer">Send on WhatsApp</a>}
      <button className="btn btn-secondary btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(link) } catch { /* ignore */ } setCopied(true); setTimeout(() => setCopied(false), 1200) }}>{copied ? 'Copied ✓' : 'Copy link'}</button>
      <a className="btn btn-secondary btn-sm" href={link} target="_blank" rel="noreferrer">Open</a>
    </div>
  )
}

function SentNotice({ r, client, content, settings, onDone }) {
  return (
    <div style={{ background: 'var(--success-bg)', border: '1px solid var(--success-line)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
      <b>Agreement sent ✓</b>
      <div>{r.emailed ? `Emailed to ${content.client.email}.` : `Not emailed: ${r.email_error}.`} Now send it on WhatsApp:</div>
      <ShareButtons link={r.link} client={client} content={content} settings={settings} days={r.days} />
      <div><button className="btn btn-secondary btn-sm" onClick={onDone}>Done</button></div>
    </div>
  )
}

function SentView({ a, client, settings, onChanged, onCancel, onNewVersion }) {
  const stage = agreementStage(a)
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const link = `${window.location.origin}/agree/${a.token}`
  const days = settings?.agreement_defaults?.link_valid_days || 14
  const resend = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await agreementsFn({ action: 'send', agreement_id: a.id, base_url: window.location.origin })
      setMsg(r.emailed ? `Emailed again to ${a.content.client.email}; link valid ${r.days} more days.` : `Link renewed for ${r.days} days. Not emailed: ${r.email_error}`)
      onChanged()
    } catch (e) { setMsg(e.message) } finally { setBusy(false) }
  }
  const pdf = async () => {
    const { data, error } = await supabase.storage.from('agreements').createSignedUrl(a.pdf_path, 300)
    if (error) return setMsg(error.message)
    window.open(data.signedUrl, '_blank')
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <b style={{ fontSize: 13 }}>Agreement v{a.version}</b><Chip stage={stage} />
        <span style={{ flex: 1 }} />
        <button className="btn btn-secondary btn-sm" onClick={() => setShow(s => !s)}>{show ? 'Hide' : 'View'}</button>
      </div>
      <div style={{ color: 'var(--text-light)', lineHeight: 1.6 }}>
        Sent {fmt(a.sent_at)}{a.emailed_to ? ` · emailed to ${a.emailed_to}` : ''}<br />
        {a.viewed_at ? `Opened ${fmt(a.viewed_at)}` : 'Not opened yet'}
        {a.status !== 'signed' && a.expires_at && <> · link valid until {fmt(a.expires_at)}</>}
        {a.status === 'signed' && <><br />Signed by <b>{a.signer_name}</b> on {fmt(a.signed_at)}</>}
      </div>
      {a.status === 'signed' && a.signature_png && <img src={a.signature_png} alt="Signature" style={{ maxWidth: 200, maxHeight: 70, background: '#fff', border: '1px solid var(--border-light)', borderRadius: 6 }} />}
      {a.status === 'sent' && <ShareButtons link={link} client={client} content={a.content} settings={settings} days={days} />}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {a.status === 'signed' && a.pdf_path && <button className="btn btn-primary btn-sm" onClick={pdf}>Signed PDF</button>}
        {a.status === 'signed' && <a className="btn btn-secondary btn-sm" href={link} target="_blank" rel="noreferrer">Signed page</a>}
        {a.status === 'sent' && <button className="btn btn-secondary btn-sm" disabled={busy} onClick={resend}>{stage === 'Expired' ? 'Renew link + email' : 'Email again'}</button>}
        {a.status === 'sent' && <button className="btn btn-secondary btn-sm" onClick={() => onCancel(a, true)}>Change scope (new version)</button>}
        {a.status === 'sent' && <button className="btn btn-secondary btn-sm" onClick={() => onCancel(a, false)}>Withdraw</button>}
        {a.status === 'signed' && <button className="btn btn-secondary btn-sm" onClick={onNewVersion}>New version</button>}
      </div>
      {msg && <div>{msg}</div>}
      {show && <div className="agr-card" style={{ margin: 0, padding: 14, boxShadow: 'none', border: '1px solid var(--border-light)' }}><AgreementDocument content={a.content} version={a.version} /></div>}
    </div>
  )
}
