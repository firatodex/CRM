import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../supabase'
import { todayStr } from '../../utils'
import { JOURNAL_CATEGORIES, categoryOf, paymentBehaviour } from '../../utils/journal'
import { DiscoverySummary } from '../DiscoveryTab'

const fmt = iso => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const TONE = { good: 'var(--success)', warn: 'var(--warning)', bad: 'var(--error)' }

// Lead screen tab (active clients): profile card + append-only journal of what we learn.
export function JournalTab({ client }) {
  const [entries, setEntries] = useState(null)
  const [profile, setProfile] = useState(null)
  const [pay, setPay] = useState(null)
  const [err, setErr] = useState(null)

  const load = useCallback(async () => {
    const [j, p, d] = await Promise.all([
      supabase.from('client_journal').select('*').eq('client_id', client.id).order('created_at', { ascending: false }),
      supabase.from('client_profile').select('*').eq('client_id', client.id).maybeSingle(),
      supabase.from('deals').select('id').eq('client_id', client.id),
    ])
    const e = j.error || p.error || d.error
    if (e) return setErr(e.message)
    setEntries(j.data || []); setProfile(p.data || { client_id: client.id })
    const ids = (d.data || []).map(x => x.id)
    if (ids.length) {
      const { data: pays } = await supabase.from('payments').select('amount, label, due_date, paid, paid_at').in('deal_id', ids)
      setPay(paymentBehaviour(pays || [], todayStr()))
    } else setPay(paymentBehaviour([], todayStr()))
  }, [client.id])
  useEffect(() => { load() }, [load])

  if (err) return <div style={{ fontSize: 12.5, color: 'var(--error)' }}>Couldn’t load the journal: {err}</div>
  if (!entries) return <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Loading…</div>
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', paddingRight: 2 }}>
      <ProfileCard key={client.id} profile={profile} pay={pay} onSaved={setProfile} />
      <DiscoverySummary clientId={client.id} />
      <AddEntry clientId={client.id} onAdded={e => setEntries(prev => [e, ...prev])} />
      {entries.length === 0
        ? <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No entries yet. Note how they behave, what went well, what to do differently.</div>
        : entries.map(e => {
          const c = categoryOf(e.category)
          return (
            <div key={e.id} style={{ background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-light)', marginBottom: 2 }}>
                {c.icon} {c.label}{e.rating ? ` · ${'★'.repeat(e.rating)}` : ''} · {fmt(e.created_at)}
              </div>
              <div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{e.note}</div>
            </div>
          )
        })}
    </div>
  )
}

function ProfileCard({ profile, pay, onSaved }) {
  const [f, setF] = useState(profile)
  const [msg, setMsg] = useState(null)
  const set = (k, v) => setF(p => ({ ...p, [k]: v === '' ? null : v }))
  const dirty = JSON.stringify(f) !== JSON.stringify(profile)
  const save = async () => {
    setMsg(null)
    const row = { client_id: f.client_id, ease_rating: f.ease_rating ? Number(f.ease_rating) : null, decision_maker: f.decision_maker || null,
      daily_user: f.daily_user || null, work_again: f.work_again || null, referral: f.referral || null, updated_at: new Date().toISOString() }
    const { data, error } = await supabase.from('client_profile').upsert(row).select().single()
    if (error) return setMsg(error.message)
    onSaved(data); setF(data); setMsg('Saved ✓')
  }
  const sel = (k, opts) => (
    <select value={f[k] ?? ''} onChange={e => set(k, e.target.value)}>
      <option value="">—</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )
  return (
    <div style={{ background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 10, padding: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Client profile</div>
      {pay && <div style={{ fontSize: 12.5, marginBottom: 8 }}>💰 Payments: <b style={{ color: TONE[pay.tone] }}>{pay.label}</b></div>}
      <div className="field-row">
        <div className="field"><label>Easy to work with</label>{sel('ease_rating', [[5, '★★★★★ Very easy'], [4, '★★★★'], [3, '★★★ OK'], [2, '★★'], [1, '★ Difficult']])}</div>
        <div className="field"><label>Work with again?</label>{sel('work_again', [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']])}</div>
      </div>
      <div className="field-row">
        <div className="field"><label>Decision maker</label><input value={f.decision_maker || ''} onChange={e => set('decision_maker', e.target.value)} placeholder="Name, role" /></div>
        <div className="field"><label>Day-to-day user</label><input value={f.daily_user || ''} onChange={e => set('daily_user', e.target.value)} placeholder="Name, phone" /></div>
      </div>
      <div className="field-row">
        <div className="field"><label>Referral / testimonial</label>{sel('referral', [['yes', 'Yes, happy to'], ['later', 'Ask later'], ['no', 'No']])}</div>
        <div className="field" style={{ justifyContent: 'flex-end', display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          <button className="btn btn-primary btn-sm" disabled={!dirty} onClick={save}>Save profile</button>
          {msg && <span style={{ fontSize: 12 }}>{msg}</span>}
        </div>
      </div>
    </div>
  )
}

function AddEntry({ clientId, onAdded }) {
  const [category, setCategory] = useState('lesson')
  const [note, setNote] = useState('')
  const [rating, setRating] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const add = async () => {
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.from('client_journal')
      .insert({ client_id: clientId, category, note: note.trim(), rating: rating ? Number(rating) : null }).select().single()
    setBusy(false)
    if (error) return setMsg(error.message)
    onAdded(data); setNote(''); setRating('')
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {JOURNAL_CATEGORIES.map(c => (
          <button key={c.key} type="button" onClick={() => setCategory(c.key)}
            style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 999, cursor: 'pointer',
              border: `1px solid ${category === c.key ? 'var(--selected)' : 'var(--border)'}`,
              background: category === c.key ? 'var(--selected)' : 'transparent', color: category === c.key ? '#fff' : 'var(--text)' }}>
            {c.icon} {c.label}
          </button>
        ))}
      </div>
      <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="What happened, what we learned, what to do next time…"
        style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <select value={rating} onChange={e => setRating(e.target.value)} style={{ fontSize: 12 }}>
          <option value="">How did it go? (optional)</option>
          {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn btn-primary btn-sm" disabled={busy || !note.trim()} onClick={add}>{busy ? 'Adding…' : 'Add entry'}</button>
      </div>
      {msg && <div style={{ fontSize: 12, color: 'var(--error)' }}>{msg}</div>}
      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Entries can’t be edited or deleted, so the history stays honest. Add a new one to correct something.</div>
    </div>
  )
}
