import { useState, useEffect } from 'react'
import { supabase } from '../../supabase'

// Nearest active clients (km) — names to drop on a call.
export function NearbyClients({ client }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [appOnly, setAppOnly] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    let alive = true
    setRows(null); setError(null)
    supabase.rpc('nearby_clients', { p_client: client.id, p_limit: 60 }).then(({ data, error }) => {
      if (!alive) return
      if (error) setError(error.message); else setRows(data || [])
    })
    return () => { alive = false }
  }, [client.id])

  const isApp = r => r.app_user ?? /crm|opscraft|software|inventory|lms/i.test(r.products || '')
  const list = (rows || []).filter(r => !appOnly || isApp(r)).slice(0, 6)
  const title = c => (c.company || c.name || '').toLowerCase().replace(/\b\w/g, m => m.toUpperCase())
  const km = r => (Number(r.km) < 3 && r.accuracy === 'town') ? 'Same city' : `${r.accuracy === 'town' ? '' : '~'}${r.km} km`
  const pitch = list.slice(0, 3).map(r => `${title(r)} (${r.place})`).join(', ')
  const copyPitch = async () => {
    const text = `EPCs near you like ${pitch} already work with us.`
    try { await navigator.clipboard.writeText(text) } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 1200)
  }

  if (error) return <div style={{ fontSize: 12, color: 'var(--error)' }}>Couldn’t load nearby clients: {error}</div>
  if (!rows) return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Finding nearest clients…</div>
  if (rows.length === 0) return (
    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
      This lead has no location yet. Set its <b>District</b> on the left and save, then reopen.
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', paddingRight: 2 }}>
      {(() => {
        const pool = (rows || []).filter(r => !appOnly || isApp(r))
        const within = d => pool.filter(r => Number(r.km) <= d).length
        const stat = (n, label) => (
          <div style={{ flex: 1, background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '8px 10px' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: n > 0 ? 'var(--success)' : 'var(--text-muted)', lineHeight: 1.1 }}>{n}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-light)', marginTop: 2 }}>{label}</div>
          </div>
        )
        const who = appOnly ? 'app users' : 'clients'
        return (
          <div style={{ display: 'flex', gap: 8 }}>
            {stat(within(50), `${who} within 50 km`)}
            {stat(within(100), `${who} within 100 km`)}
          </div>
        )
      })()}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11.5, color: 'var(--text-light)' }}>Nearest Dyzen clients</span>
        <label style={{ fontSize: 11.5, color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
          <input type="checkbox" checked={appOnly} onChange={e => setAppOnly(e.target.checked)} style={{ accentColor: 'var(--selected)' }} />
          App users only
        </label>
      </div>

      {list.length > 0 && (
        <div style={{ padding: '10px 12px', background: 'var(--primary-light)', borderRadius: 8, borderLeft: '3px solid var(--primary)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--link)', letterSpacing: '0.5px', textTransform: 'uppercase' }}>Say on the call</div>
          <div style={{ fontSize: 13, color: 'var(--text-dark)', marginTop: 4, lineHeight: 1.45 }}>“EPCs near you like {pitch} already work with us.”</div>
          <button onClick={copyPitch} style={{ marginTop: 6, background: 'none', border: 'none', padding: 0, fontSize: 12, color: copied ? 'var(--success)' : 'var(--link)', cursor: 'pointer', fontWeight: 600 }}>
            {copied ? '✓ Copied' : 'Copy line'}
          </button>
        </div>
      )}
      {list.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No app users found nearby. Untick the filter to see all clients.</div>}

      {list.map((r, i) => (
        <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '22px minmax(0,1fr) auto', gap: 8, alignItems: 'center',
          background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderLeft: `3px solid ${i === 0 ? 'var(--success)' : 'var(--border-light)'}`,
          borderRadius: 8, padding: '7px 10px' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center' }}>{i + 1}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 650, color: 'var(--text-dark)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title(r)}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-light)', marginTop: 2, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <span>{r.place}{r.won_at && <> · since {new Date(r.won_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</>}</span>
              {isApp(r)
                ? <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--success)', background: 'var(--success-bg)', borderRadius: 4, padding: '0 5px' }}>✓ App user</span>
                : <span style={{ fontSize: 11.5, color: 'var(--text-muted)', background: 'var(--bg-light)', borderRadius: 4, padding: '0 5px' }}>{r.products || 'Not marked as app user'}</span>}
            </div>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700, color: i === 0 ? 'var(--success)' : 'var(--text-body)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{km(r)}</span>
        </div>
      ))}

      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Straight-line distance between office addresses (PM Surya Ghar portal). “~” = no town in the address, district estimate.</div>
    </div>
  )
}
