import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../../supabase'
import { JOURNAL_CATEGORIES, categoryOf } from '../../utils/journal'

const fmt = iso => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

// Every journal entry across clients — lessons and problems first — searchable.
export default function LessonsPage({ onOpenClient }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState(null)
  const [cat, setCat] = useState('lesson,problem')
  const [q, setQ] = useState('')
  useEffect(() => {
    supabase.from('client_journal').select('*, clients(id, name, company)').order('created_at', { ascending: false }).limit(1000)
      .then(({ data, error }) => error ? setErr(error.message) : setRows(data || []))
  }, [])
  const list = useMemo(() => {
    const cats = cat ? cat.split(',') : null
    const needle = q.trim().toLowerCase()
    return (rows || []).filter(r => (!cats || cats.includes(r.category))
      && (!needle || `${r.note} ${r.clients?.name || ''} ${r.clients?.company || ''}`.toLowerCase().includes(needle)))
  }, [rows, cat, q])

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '20px 16px 60px' }}>
      <h2 style={{ margin: '0 0 4px' }}>Lessons</h2>
      <div style={{ fontSize: 13, color: 'var(--text-light)', marginBottom: 12 }}>What we learned from clients. Add entries from a client’s Journal tab.</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <select value={cat} onChange={e => setCat(e.target.value)}>
          <option value="lesson,problem">💡 Lessons + ⚠️ problems</option>
          <option value="">All entries</option>
          {JOURNAL_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.icon} {c.label}</option>)}
        </select>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notes or client" style={{ flex: 1, minWidth: 200 }} />
      </div>
      {err && <div style={{ color: 'var(--error)' }}>{err}</div>}
      {!rows && !err && <div style={{ color: 'var(--text-muted)' }}>Loading…</div>}
      {rows && list.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Nothing here yet.</div>}
      {list.map(r => {
        const c = categoryOf(r.category)
        return (
          <div key={r.id} style={{ background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 10, padding: '10px 12px', marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text-light)', marginBottom: 3 }}>
              {c.icon} {c.label} · <button onClick={() => onOpenClient?.(r.client_id)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary)', cursor: 'pointer', fontSize: 12 }}>{r.clients?.company || r.clients?.name || 'Client'}</button>
              {r.rating ? ` · ${'★'.repeat(r.rating)}` : ''} · {fmt(r.created_at)}
            </div>
            <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{r.note}</div>
          </div>
        )
      })}
    </div>
  )
}
