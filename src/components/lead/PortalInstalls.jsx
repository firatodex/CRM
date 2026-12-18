import { useState, useEffect } from 'react'
import { supabase } from '../../supabase'
import { formatDisplayDate } from '../../utils'
import { summarizeInstalls } from '../../utils/installs'

// PM Surya Ghar installs for this lead (matched on its phone numbers), read-only.
export function PortalInstalls({ client }) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let alive = true
    setState({ loading: true })
    supabase.rpc('client_installs', { p_client: client.id }).then(({ data, error }) => {
      if (!alive) return
      setState(error ? { error: error.message } : { data: summarizeInstalls(data?.[0]) })
    })
    return () => { alive = false }
  }, [client.id, client.phone])

  const nf = n => Number(n).toLocaleString('en-IN')
  const box = (value, label, sub) => (
    <div style={{ flex: 1, background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '8px 10px' }}>
      <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 11.5, color: 'var(--text-light)', marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>{sub}</div>}
    </div>
  )

  let body
  if (state.loading) body = <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Loading portal data…</div>
  else if (state.error) body = <div style={{ fontSize: 12, color: 'var(--error)' }}>Couldn’t load portal data: {state.error}</div>
  else if (!state.data) body = <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No PM Surya Ghar vendor matches this lead’s phone numbers.</div>
  else {
    const s = state.data
    body = (
      <>
        <div style={{ display: 'flex', gap: 8 }}>
          {box(nf(s.total), 'Total installs (Gujarat)', s.india != null ? `${nf(s.india)} all India` : null)}
          {box(s.lastMonth != null ? `+${nf(s.lastMonth)}` : '—', 'Last month',
            s.from ? `${formatDisplayDate(s.from)} → ${formatDisplayDate(s.asOf)}` : 'needs an older snapshot')}
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
          Portal name: {s.vendorName} · as of {formatDisplayDate(s.asOf)}
        </div>
      </>
    )
  }

  return (
    <>
      <div className="section-label">PM Surya Ghar</div>
      <div style={{ marginBottom: 12 }}>{body}</div>
    </>
  )
}
