import { useState, useEffect } from 'react'
import { supabase } from '../../supabase'
import { nextTerms } from '../../utils/agreement'
import { agreementsFn } from '../agreement/agreementApi'
import { Section, useSaver, Field, SaveRow, grid } from './ui'
import WhatsAppSettings from './WhatsAppSettings'

// Settings: company details, email sending, agreement defaults, terms, product templates.
// Values live in app_settings; the email API key goes to Vault (write-only from here).
export default function SettingsPage() {
  const [s, setS] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    supabase.from('app_settings').select('key, value').then(({ data, error }) => {
      if (error) return setErr(error.message)
      const o = {}; (data || []).forEach(r => { o[r.key] = r.value }); setS(o)
    })
  }, [])
  const save = async (key, value) => {
    const { error } = await supabase.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() })
    if (error) throw error
    setS(prev => ({ ...prev, [key]: value }))
  }

  if (err) return <div style={{ padding: 24, color: 'var(--error)' }}>Couldn’t load settings: {err}</div>
  if (!s) return <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading settings…</div>
  return (
    <div className="settings-page" style={{ maxWidth: 860, margin: '0 auto', padding: '20px 16px 60px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h2 style={{ margin: 0 }}>Settings</h2>
      <CompanySection value={s.company || {}} onSave={v => save('company', v)} />
      <EmailSection value={s.email || {}} onSave={v => save('email', v)} />
      <WhatsAppSettings value={s.whatsapp || {}} contacts={s.notify_contacts || []} onSave={v => save('whatsapp', v)} onSaveContacts={v => save('notify_contacts', v)} />
      <DefaultsSection value={s.agreement_defaults || {}} onSave={v => save('agreement_defaults', v)} />
      <TermsSection value={s.agreement_terms || { version: 0, text: '' }} onSave={v => save('agreement_terms', v)} />
      <TemplatesSection value={s.product_templates || []} onSave={v => save('product_templates', v)} />
    </div>
  )
}




function CompanySection({ value, onSave }) {
  const [f, setF] = useState(value)
  const sv = useSaver(onSave)
  const set = (k, v) => setF(p => ({ ...p, [k]: v }))
  const input = (k, ph) => <input value={f[k] || ''} onChange={e => set(k, e.target.value)} placeholder={ph} />
  return (
    <Section title="Company details" hint="Shown at the top of every agreement and its PDF.">
      <div style={grid}>
        <Field label="Company name">{input('name')}</Field>
        <Field label="GSTIN">{input('gstin')}</Field>
        <Field label="Address" wide>{input('address', 'Full address')}</Field>
        <Field label="Phone">{input('phone')}</Field>
        <Field label="Email">{input('email')}</Field>
        <Field label="Website">{input('website')}</Field>
        <Field label="Signatory name">{input('signatory_name')}</Field>
        <Field label="Signatory title">{input('signatory_title', 'e.g. Proprietor')}</Field>
      </div>
      <SaveRow sv={sv} onClick={() => sv.run(f)} />
    </Section>
  )
}

function EmailSection({ value, onSave }) {
  const [f, setF] = useState({ provider: 'resend', ...value })
  const [key, setKey] = useState('')
  const [keyStatus, setKeyStatus] = useState(null)
  const [keyMsg, setKeyMsg] = useState(null)
  const [testTo, setTestTo] = useState('')
  const [testMsg, setTestMsg] = useState(null)
  const sv = useSaver(onSave)
  const set = (k, v) => setF(p => ({ ...p, [k]: v }))
  const loadStatus = () => supabase.rpc('app_secret_status').then(({ data }) => setKeyStatus((data || []).find(r => r.name === 'email_api_key') || null))
  useEffect(() => { loadStatus() }, [])

  const saveKey = async () => {
    setKeyMsg(null)
    const { error } = await supabase.rpc('set_app_secret', { p_name: 'email_api_key', p_value: key })
    if (error) return setKeyMsg(error.message)
    setKey(''); setKeyMsg('API key saved ✓'); loadStatus()
  }
  const test = async () => {
    setTestMsg('Sending…')
    try { await agreementsFn({ action: 'test_email', to: testTo }); setTestMsg(`Sent ✓ — check ${testTo}`) } catch (e) { setTestMsg(e.message) }
  }

  return (
    <Section title="Email sending" hint="Agreements and signed copies are emailed from this address. The sending domain must be verified with the provider.">
      <div style={grid}>
        <Field label="Provider">
          <select value={f.provider} onChange={e => set('provider', e.target.value)}>
            <option value="resend">Resend (resend.com)</option>
            <option value="zeptomail">Zoho ZeptoMail (zeptomail.in)</option>
          </select>
        </Field>
        <Field label="From email"><input value={f.from_email || ''} onChange={e => set('from_email', e.target.value)} placeholder="accounts@yourdomain.in" /></Field>
        <Field label="From name"><input value={f.from_name || ''} onChange={e => set('from_name', e.target.value)} /></Field>
        <Field label="Send me a copy at"><input value={f.copy_to || ''} onChange={e => set('copy_to', e.target.value)} placeholder="your email (signed copies)" /></Field>
      </div>
      <SaveRow sv={sv} onClick={() => sv.run(f)} />

      <div style={{ borderTop: '1px solid var(--border-light)', marginTop: 14, paddingTop: 14 }}>
        <div className="field">
          <label>API key {keyStatus?.is_set
            ? <span style={{ color: 'var(--success)', fontWeight: 600 }}>· set{keyStatus.updated_at ? ` (updated ${new Date(keyStatus.updated_at).toLocaleDateString('en-IN')})` : ''}</span>
            : <span style={{ color: 'var(--error)', fontWeight: 600 }}>· not set</span>}</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder={keyStatus?.is_set ? 'Paste a new key to replace it' : 'Paste the API key'} style={{ flex: 1 }} />
            <button className="btn btn-primary btn-sm" disabled={!key.trim()} onClick={saveKey}>Save key</button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 4 }}>Stored encrypted in the database vault. It can be replaced but never shown again.</div>
          {keyMsg && <div style={{ fontSize: 12.5, marginTop: 4 }}>{keyMsg}</div>}
        </div>
        <div className="field">
          <label>Send a test email</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={testTo} onChange={e => setTestTo(e.target.value)} placeholder="you@example.com" style={{ flex: 1 }} />
            <button className="btn btn-secondary btn-sm" disabled={!testTo.includes('@')} onClick={test}>Send test</button>
          </div>
          {testMsg && <div style={{ fontSize: 12.5, marginTop: 4 }}>{testMsg}</div>}
        </div>
      </div>
    </Section>
  )
}

function DefaultsSection({ value, onSave }) {
  const [f, setF] = useState({ link_valid_days: 14, changes_days: 30, support_days: 90, ...value })
  const sv = useSaver(onSave)
  const num = k => <input type="number" min="1" value={f[k]} onChange={e => setF(p => ({ ...p, [k]: Number(e.target.value) || '' }))} />
  return (
    <Section title="Agreement defaults" hint="Prefilled in every new agreement; you can change them per agreement.">
      <div style={grid}>
        <Field label="Signing link valid for (days)">{num('link_valid_days')}</Field>
        <Field label="Changes window after delivery (days)">{num('changes_days')}</Field>
        <Field label="Support period after delivery (days)">{num('support_days')}</Field>
      </div>
      <SaveRow sv={sv} onClick={() => sv.run(f)} />
    </Section>
  )
}

function TermsSection({ value, onSave }) {
  const [text, setText] = useState(value.text || '')
  const sv = useSaver(onSave)
  const changed = text.trim() !== String(value.text || '').trim()
  return (
    <Section title={`Terms & conditions (version ${value.version || 0})`}
      hint="Copied into each agreement when it is created. Saving a change makes a new version; agreements already sent keep the version they were sent with.">
      <textarea value={text} onChange={e => setText(e.target.value)} rows={18}
        style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 13, lineHeight: 1.5, padding: 10, borderRadius: 8, border: '1px solid var(--border)' }} />
      <SaveRow sv={sv} disabled={!changed} label={changed ? `Save as version ${(value.version || 0) + 1}` : 'No changes'}
        onClick={() => sv.run(nextTerms(value, text))} />
    </Section>
  )
}

function TemplatesSection({ value, onSave }) {
  const toForm = v => v.map(t => ({ product: t.product || '', provides: (t.provides || []).join('\n'), client_duties: (t.client_duties || []).join('\n') }))
  const [list, setList] = useState(() => toForm(value))
  const sv = useSaver(onSave)
  const upd = (i, k, v) => setList(l => l.map((t, j) => j === i ? { ...t, [k]: v } : t))
  const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean)
  const ta = (i, k) => <textarea rows={6} value={list[i][k]} onChange={e => upd(i, k, e.target.value)}
    style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} />
  return (
    <Section title="Scope templates per product" hint="When an agreement is created, the template whose product matches the deal is filled in. One item per line.">
      {list.map((t, i) => (
        <div key={i} style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 12, marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <input value={t.product} onChange={e => upd(i, 'product', e.target.value)} placeholder="Product name" style={{ flex: 1, minWidth: 0, fontWeight: 600 }} />
            <button className="btn btn-secondary btn-sm" onClick={() => setList(l => l.filter((_, j) => j !== i))}>Remove</button>
          </div>
          <div style={grid}>
            <Field label="What Dyzen provides">{ta(i, 'provides')}</Field>
            <Field label="What the client provides">{ta(i, 'client_duties')}</Field>
          </div>
        </div>
      ))}
      <button className="btn btn-secondary btn-sm" onClick={() => setList(l => [...l, { product: '', provides: '', client_duties: '' }])}>+ Add product</button>
      <SaveRow sv={sv} onClick={() => sv.run(list.filter(t => t.product.trim()).map(t => ({ product: t.product.trim(), provides: lines(t.provides), client_duties: lines(t.client_duties) })))} />
    </Section>
  )
}

