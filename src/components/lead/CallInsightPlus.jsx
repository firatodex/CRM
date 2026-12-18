import { useState } from 'react'

// Highlighted "+" on a call-history entry. Shown only when the Echo/Claude review
// found something the person's own note lacks (missed details, coaching, or the
// call's main point missing from the note). Opening it never changes the note.
function List({ title, items }) {
  const list = Array.isArray(items) ? items.filter(Boolean) : []
  if (!list.length) return null
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--text-muted)' }}>{title}</div>
      <ul style={{ margin: '3px 0 0', paddingLeft: 18, fontSize: 12.5, lineHeight: 1.45 }}>
        {list.map((x, i) => <li key={i}>{typeof x === 'string' ? x : JSON.stringify(x)}</li>)}
      </ul>
    </div>
  )
}

export function CallInsightPlus({ insight }) {
  const [open, setOpen] = useState(false)
  if (!insight || !insight.has_plus) return null
  return (
    <div style={{ marginTop: 6 }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        title="Call analysis adds something your note does not have"
        style={{
          border: '1px solid var(--warning)', background: 'var(--warning-bg)', color: 'var(--warning)',
          borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
        }}
      >
        {open ? '−' : '+'} {insight.plus_reason || 'Call analysis'}
      </button>
      {open && (
        <div style={{ marginTop: 6, borderLeft: '3px solid var(--warning)', background: 'var(--bg-lighter)', padding: '8px 10px', borderRadius: '0 6px 6px 0' }}>
          <List title="Missed details" items={insight.missed_details} />
          {insight.summary && (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--text-muted)' }}>Summary</div>
              <div style={{ fontSize: 12.5, lineHeight: 1.45, marginTop: 3 }}>{insight.summary}</div>
            </div>
          )}
          <List title="Lessons" items={insight.lessons} />
          <List title="Good parts" items={insight.good_parts} />
          <List title="Bad parts" items={insight.bad_parts} />
          <List title="Pauses and silences" items={insight.pauses} />
          {insight.doc_url && (
            <div style={{ marginTop: 8, fontSize: 12.5 }}>
              <a href={insight.doc_url} target="_blank" rel="noreferrer">Open full transcript</a>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
