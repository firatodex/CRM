import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { waFn } from '../settings/WhatsAppSettings'

// Send an approved WhatsApp template to this lead from the CRM. The sent text is logged in the call history.
const varsIn = body => {
  const ns = [...String(body).matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1]))
  return ns.length ? Math.max(...ns) : 0
}
const fill = (body, vals) => String(body).replace(/\{\{(\d+)\}\}/g, (_m, n) => vals[n - 1] || `{{${n}}}`)

export function WaTemplateSend({ client, onClose }) {
  const [templates, setTemplates] = useState(null)
  const [pick, setPick] = useState('')
  const [vals, setVals] = useState([])
  const [state, setState] = useState(null)

  useEffect(() => {
    supabase.from('wa_templates').select('name, language, body, purpose').eq('status', 'APPROVED').order('name')
      .then(({ data }) => setTemplates(data || []))
  }, [])
  const t = (templates || []).find(x => `${x.name}|${x.language}` === pick)
  const n = t ? varsIn(t.body) : 0

  const choose = key => {
    setPick(key); setState(null)
    const first = String(client.name || '').split(/\s+/)[0] || ''
    setVals(key ? [first] : [])
  }
  const send = async () => {
    setState({ busy: true })
    try {
      await waFn({ action: 'send', to: client.phone, to_name: client.name, client_id: client.id, template: t.name, language: t.language, params: vals.slice(0, n) })
      setState({ ok: true })
    } catch (e) { setState({ error: e.message }) }
  }

  return (
    <div className="modal-overlay" onClick={e => { e.stopPropagation(); onClose() }}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
        <h3 style={{ marginTop: 0 }}>WhatsApp template to {client.company || client.name}</h3>
        {templates === null ? <div>Loading…</div> : templates.length === 0 ? (
          <div style={{ color: 'var(--text-light)' }}>No approved templates yet. Write and submit one in Settings › WhatsApp.</div>
        ) : (
          <>
            <div className="field">
              <label>Template</label>
              <select value={pick} onChange={e => choose(e.target.value)}>
                <option value="">Choose…</option>
                {templates.map(x => <option key={`${x.name}|${x.language}`} value={`${x.name}|${x.language}`}>{x.name} ({x.language})</option>)}
              </select>
            </div>
            {t && Array.from({ length: n }, (_, i) => (
              <div className="field" key={i}>
                <label>{`{{${i + 1}}}`}</label>
                <input value={vals[i] || ''} onChange={e => setVals(v => { const c = [...v]; c[i] = e.target.value; return c })} />
              </div>
            ))}
            {t && <div style={{ fontSize: 13, background: 'var(--bg-light)', borderRadius: 8, padding: 10, whiteSpace: 'pre-wrap' }}>{fill(t.body, vals)}</div>}
          </>
        )}
        {state?.error && <div style={{ color: 'var(--error)', fontSize: 12.5, marginTop: 8 }}>{state.error}</div>}
        {state?.ok && <div style={{ color: 'var(--success)', fontSize: 12.5, marginTop: 8 }}>Sent ✓ and logged in the call history</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>{state?.ok ? 'Close' : 'Cancel'}</button>
          {!state?.ok && <button className="btn btn-whatsapp btn-sm" disabled={!t || state?.busy || vals.slice(0, n).some(v => !String(v || '').trim()) || vals.length < n}
            onClick={send}>{state?.busy ? 'Sending…' : 'Send'}</button>}
        </div>
      </div>
    </div>
  )
}
