import { useState, useEffect } from 'react'
import { supabase } from '../../supabase'
import { Section, Field, SaveRow, useSaver, grid } from './ui'

// Settings › WhatsApp: connect the Cloud API number, people who get GST reminders, and templates.
// The access token goes to the database vault (write-only from here); only the whatsapp edge function reads it.
export const waFn = async body => {
  const { data, error } = await supabase.functions.invoke('whatsapp', { body })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).error || msg } catch { /* keep generic message */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

const STATUS_STYLE = {
  APPROVED: ['var(--success)', 'var(--success-bg)', 'Approved'],
  PENDING: ['var(--warning)', 'var(--warning-bg)', 'Waiting for Meta'],
  IN_APPEAL: ['var(--warning)', 'var(--warning-bg)', 'In appeal'],
  REJECTED: ['var(--error)', 'var(--error-bg)', 'Rejected'],
  PAUSED: ['var(--error)', 'var(--error-bg)', 'Paused by Meta'],
  DISABLED: ['var(--error)', 'var(--error-bg)', 'Disabled'],
  DRAFT: ['var(--text-light)', 'var(--surface2, #f1f3f6)', 'Draft, not submitted'],
}
export function TemplateStatus({ status }) {
  const [c, bg, label] = STATUS_STYLE[status] || STATUS_STYLE.DRAFT
  return <span style={{ fontSize: 12, fontWeight: 600, padding: '2px 9px', borderRadius: 999, color: c, background: bg, whiteSpace: 'nowrap' }}>{label}</span>
}

export default function WhatsAppSettings({ value, contacts, onSave, onSaveContacts }) {
  return (
    <>
      <ConnectSection value={value} onSave={onSave} />
      <ContactsSection value={contacts} onSave={onSaveContacts} />
      <TemplatesSection />
    </>
  )
}

function ConnectSection({ value, onSave }) {
  const [f, setF] = useState({ graph_version: 'v23.0', ...value })
  const [token, setToken] = useState('')
  const [tokenSet, setTokenSet] = useState(null)
  const [msg, setMsg] = useState(null)
  const [check, setCheck] = useState(null)
  const sv = useSaver(onSave)
  const set = (k, v) => setF(p => ({ ...p, [k]: v }))
  const loadStatus = () => supabase.rpc('app_secret_status').then(({ data }) => setTokenSet((data || []).find(r => r.name === 'wa_token') || null))
  useEffect(() => { loadStatus() }, [])

  const saveToken = async () => {
    setMsg(null)
    const { error } = await supabase.rpc('set_app_secret', { p_name: 'wa_token', p_value: token })
    if (error) return setMsg(error.message)
    setToken(''); setMsg('Token saved ✓'); loadStatus()
  }
  const test = async () => {
    setCheck({ busy: true })
    try { setCheck(await waFn({ action: 'status' })) } catch (e) { setCheck({ error: e.message }) }
  }

  return (
    <Section title="WhatsApp" hint="Official WhatsApp Cloud API. Messages to people who haven't written to you in the last 24 hours must use a template approved by Meta.">
      <div style={grid}>
        <Field label="Number"><input value={f.display_number || ''} onChange={e => set('display_number', e.target.value)} placeholder="8320227903" /></Field>
        <Field label="Phone number ID"><input value={f.phone_number_id || ''} onChange={e => set('phone_number_id', e.target.value.trim())} placeholder="from Meta › WhatsApp › API setup" /></Field>
        <Field label="WhatsApp Business Account ID"><input value={f.waba_id || ''} onChange={e => set('waba_id', e.target.value.trim())} placeholder="from Meta › WhatsApp › API setup" /></Field>
      </div>
      <SaveRow sv={sv} onClick={() => sv.run(f)} />

      <div style={{ borderTop: '1px solid var(--border-light)', marginTop: 14, paddingTop: 14 }}>
        <div className="field">
          <label>Access token {tokenSet?.is_set
            ? <span style={{ color: 'var(--success)', fontWeight: 600 }}>· set{tokenSet.updated_at ? ` (updated ${new Date(tokenSet.updated_at).toLocaleDateString('en-IN')})` : ''}</span>
            : <span style={{ color: 'var(--error)', fontWeight: 600 }}>· not set</span>}</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} placeholder={tokenSet?.is_set ? 'Paste a new token to replace it' : 'Paste the permanent (system user) token'} style={{ flex: 1 }} />
            <button className="btn btn-primary btn-sm" disabled={!token.trim()} onClick={saveToken}>Save token</button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 4 }}>Stored encrypted in the database vault. It can be replaced but never shown again. Use a system user token with whatsapp_business_messaging and whatsapp_business_management.</div>
          {msg && <div style={{ fontSize: 12.5, marginTop: 4 }}>{msg}</div>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={test} disabled={check?.busy}>{check?.busy ? 'Checking…' : 'Check connection'}</button>
          {check?.error && <span style={{ color: 'var(--error)', fontSize: 12.5 }}>{check.error}</span>}
          {check?.ok && <span style={{ fontSize: 12.5 }}>✓ Connected: <b>{check.name || '—'}</b> · {check.number} · quality {String(check.quality || '—').toLowerCase()} · limit {check.limit || '—'}</span>}
        </div>
      </div>
    </Section>
  )
}

function ContactsSection({ value, onSave }) {
  const [rows, setRows] = useState(Array.isArray(value) ? value : [])
  const sv = useSaver(onSave)
  const set = (i, k, v) => setRows(r => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return (
    <Section title="GST reminder contacts" hint="These people get the GST due and overdue reminders by email and, once the templates are approved, on WhatsApp.">
      {rows.map((r, i) => (
        <div key={i} style={{ ...grid, alignItems: 'end' }}>
          <Field label="Name"><input value={r.name || ''} onChange={e => set(i, 'name', e.target.value)} /></Field>
          <Field label="WhatsApp number"><input value={r.phone || ''} onChange={e => set(i, 'phone', e.target.value)} placeholder="10-digit mobile" inputMode="tel" /></Field>
          <Field label="Email"><input value={r.email || ''} onChange={e => set(i, 'email', e.target.value)} /></Field>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn btn-secondary btn-sm" onClick={() => setRows(r => [...r, { name: '', phone: '', email: '', gst: true }])}>+ Add person</button>
      </div>
      <SaveRow sv={sv} onClick={() => sv.run(rows.filter(r => r.name || r.phone || r.email))} />
    </Section>
  )
}

const EMPTY = { name: '', category: 'UTILITY', language: 'en', body: '', example: '', purpose: '' }

function TemplatesSection() {
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState(null)
  const [note, setNote] = useState(null)
  const [draft, setDraft] = useState(null)

  const load = () => supabase.from('wa_templates').select('*').order('created_at').then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])

  const run = async (key, fn, okMsg) => {
    setBusy(key); setNote(null)
    try { const r = await fn(); setNote(okMsg(r)); await load() } catch (e) { setNote(`⚠ ${e.message}`) } finally { setBusy(null) }
  }
  const sync = () => run('sync', () => waFn({ action: 'sync_templates' }), r => `Updated from Meta: ${r.templates} templates`)
  const submit = t => run(t.id, () => waFn({ action: 'submit_template', id: t.id }), r => `${t.name}: sent to Meta (${String(r.status).toLowerCase()})`)
  const saveDraft = async () => {
    const example = draft.example.split('|').map(s => s.trim()).filter(Boolean)
    const name = draft.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
    const row = { name, category: draft.category, language: draft.language, body: draft.body.trim(), example, purpose: draft.purpose || null }
    const { error } = draft.id
      ? await supabase.from('wa_templates').update({ ...row, status: 'DRAFT', updated_at: new Date().toISOString() }).eq('id', draft.id)
      : await supabase.from('wa_templates').insert(row)
    if (error) return setNote(`⚠ ${error.message}`)
    setDraft(null); load()
  }

  return (
    <Section title="WhatsApp templates" hint="Write a template, submit it, and Meta usually decides within minutes to a few hours. Utility = reminders, invoices, updates (cheap). Marketing = offers and outreach.">
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-secondary btn-sm" onClick={sync} disabled={busy === 'sync'}>{busy === 'sync' ? 'Refreshing…' : 'Refresh status from Meta'}</button>
        <button className="btn btn-secondary btn-sm" onClick={() => setDraft({ ...EMPTY })}>+ New template</button>
      </div>
      {note && <div style={{ fontSize: 12.5, marginBottom: 8 }}>{note}</div>}
      {!list ? <div style={{ color: 'var(--text-light)' }}>Loading…</div> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {list.map(t => (
            <div key={t.id} style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: '10px 12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <div><b style={{ fontSize: 13.5 }}>{t.name}</b> <span style={{ fontSize: 12, color: 'var(--text-light)' }}>· {t.category.toLowerCase()} · {t.language}</span></div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <TemplateStatus status={t.status} />
                  {['DRAFT', 'REJECTED'].includes(t.status) && <>
                    <button className="btn btn-secondary btn-sm" onClick={() => setDraft({ ...t, example: (t.example || []).join(' | ') })}>Edit</button>
                    <button className="btn btn-primary btn-sm" disabled={busy === t.id} onClick={() => submit(t)}>{busy === t.id ? 'Submitting…' : 'Submit to Meta'}</button>
                  </>}
                </div>
              </div>
              {t.purpose && <div style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 2 }}>{t.purpose}</div>}
              <div style={{ fontSize: 13, marginTop: 6, whiteSpace: 'pre-wrap' }}>{t.body}</div>
              {t.reason && <div style={{ fontSize: 12.5, color: 'var(--error)', marginTop: 4 }}>Meta's reason: {t.reason}</div>}
            </div>
          ))}
        </div>
      )}

      {draft && (
        <div style={{ borderTop: '1px solid var(--border-light)', marginTop: 14, paddingTop: 14 }}>
          <div style={grid}>
            <Field label="Name (lowercase, underscores)"><input value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} placeholder="call_followup" disabled={!!draft.meta_id} /></Field>
            <Field label="Category">
              <select value={draft.category} onChange={e => setDraft(d => ({ ...d, category: e.target.value }))}>
                <option value="UTILITY">Utility (reminders, invoices, updates)</option>
                <option value="MARKETING">Marketing (offers, outreach)</option>
              </select>
            </Field>
            <Field label="Language">
              <select value={draft.language} onChange={e => setDraft(d => ({ ...d, language: e.target.value }))}>
                <option value="en">English</option><option value="hi">Hindi</option><option value="gu">Gujarati</option>
              </select>
            </Field>
            <Field label="Message (use {{1}}, {{2}} … for values)" wide>
              <textarea rows={4} value={draft.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value }))} placeholder="Hi {{1}}, …" />
            </Field>
            <Field label="Sample values, one per {{n}}, separated by |" wide>
              <input value={draft.example} onChange={e => setDraft(d => ({ ...d, example: e.target.value }))} placeholder="Manav | 25 Dec 2026" />
            </Field>
            <Field label="What it's for (only you see this)" wide><input value={draft.purpose || ''} onChange={e => setDraft(d => ({ ...d, purpose: e.target.value }))} /></Field>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn btn-primary btn-sm" disabled={!draft.name.trim() || !draft.body.trim()} onClick={saveDraft}>Save draft</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
    </Section>
  )
}
