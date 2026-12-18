import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import {
  QUAL_CHECKS, QUAL_STATUSES, MIN_INSTALLS_PER_MONTH, STALE_AFTER_DAYS,
  computeQualStatus, isStale, recordQualCheck,
} from '../qualChecks'

// ── Discovery (PSDM) tab: qualification card filled during live calls ─────
// Every recording appends a new row to qual_checks; nothing is edited or deleted here.

const fmtDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const who = email => (email ? email.split('@')[0] : null)

export function QualStatusBadge({ status, size = 'sm' }) {
  const s = QUAL_STATUSES[status] || QUAL_STATUSES.not_started
  return (
    <span style={{
      display: 'inline-block', fontSize: size === 'lg' ? 12 : 10.5, fontWeight: 700, lineHeight: 1.5,
      color: s.color, background: s.bg, borderRadius: 4, padding: size === 'lg' ? '2px 8px' : '0 6px', whiteSpace: 'nowrap',
    }}>{s.label}</span>
  )
}

export default function DiscoveryTab({ client }) {
  const [rows, setRows] = useState(null)   // full history, newest first
  const [error, setError] = useState(null)

  async function load() {
    const { data, error } = await supabase
      .from('qual_checks').select('*').eq('client_id', client.id)
      .order('recorded_at', { ascending: false })
    if (error) setError(error.message); else { setError(null); setRows(data || []) }
  }
  useEffect(() => { setRows(null); load() }, [client.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !rows) return <div style={{ fontSize: 12, color: 'var(--error)' }}>Couldn’t load checks: {error}</div>
  if (!rows) return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Loading…</div>

  const byKey = {}
  rows.forEach(r => { (byKey[r.check_key] ??= []).push(r) })
  const latest = Object.fromEntries(Object.entries(byKey).map(([k, list]) => [k, list[0]]))
  const status = computeQualStatus(latest)
  const passCount = QUAL_CHECKS.filter(c => latest[c.key]?.passed).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', paddingRight: 2, minHeight: 0 }}>
      {/* Status */}
      <div style={{ background: QUAL_STATUSES[status].bg, borderLeft: `3px solid ${QUAL_STATUSES[status].color}`, borderRadius: 8, padding: '8px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <QualStatusBadge status={status} size="lg" />
          <span style={{ fontSize: 12, color: 'var(--text-light)' }}>{passCount}/4 pass{latest.D ? (latest.D.passed ? ' · D ✓' : ' · D ✗') : ''}</span>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-dark)', marginTop: 6 }}>Next: {QUAL_STATUSES[status].next}</div>
      </div>

      {error && <div style={{ fontSize: 12, color: 'var(--error)' }}>{error}</div>}

      {QUAL_CHECKS.map(check => (
        <CheckRow key={check.key} check={check} history={byKey[check.key] || []} clientId={client.id}
          onRecorded={load} onError={setError} />
      ))}

      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
        Status uses the latest entry of each check. Demo-ready = 3–4 pass incl. D · Get missing = 2 pass, or 3 without D · Close out = 0–1 pass.
        Checks older than {STALE_AFTER_DAYS} days are dimmed.
      </div>
    </div>
  )
}

function CheckRow({ check, history, clientId, onRecorded, onError }) {
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [installs, setInstalls] = useState('')
  const [saving, setSaving] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const latest = history[0]
  const stale = latest && isStale(latest.recorded_at)
  const isSize = check.key === 'S'
  const autoPass = installs !== '' && Number(installs) >= MIN_INSTALLS_PER_MONTH

  async function save(passed) {
    if (isSize && installs === '') return
    setSaving(true)
    try {
      await recordQualCheck({ clientId, key: check.key, passed, note, installs })
      setNote(''); setInstalls(''); setShowNote(false)
      await onRecorded()
    } catch (e) {
      onError(`Couldn’t save ${check.title}: ${e.message || e}`)
    } finally { setSaving(false) }
  }

  return (
    <div className="qual-row">
      {/* One line: check name · latest result · record buttons */}
      <div className="qual-row-head">
        <div className="qual-row-title">
          <span className="qual-row-key">{check.key}</span>{check.title}
        </div>
        {latest ? (
          <span className="qual-row-latest" style={{ opacity: stale ? 0.5 : 1 }}
            title={stale ? `Older than ${STALE_AFTER_DAYS} days: re-check` : undefined}>
            <b style={{ color: latest.passed ? 'var(--success)' : 'var(--error)' }}>
              {latest.passed ? 'Pass' : 'Fail'}
              {isSize && latest.installs_per_month != null ? ` (${latest.installs_per_month}/mo)` : ''}
            </b>
            {' · '}{fmtDate(latest.recorded_at)}{stale ? ' · re-check' : ''}
          </span>
        ) : (
          <span className="qual-row-latest">Not recorded</span>
        )}
        <div className="qual-row-actions">
          {isSize ? (
            <>
              <input type="number" inputMode="numeric" min="0" value={installs} onChange={e => setInstalls(e.target.value)}
                placeholder="/mo" aria-label="Installs per month" className="qual-installs" />
              <button type="button" className="qual-btn" disabled={saving || installs === ''} onClick={() => save(autoPass)}
                title="Record installs per month"
                style={installs === '' ? undefined : autoPass
                  ? { background: 'var(--success-bg)', color: 'var(--success)', borderColor: 'var(--success-line)' }
                  : { background: 'var(--error-bg)', color: 'var(--error)', borderColor: 'var(--error-line)' }}>
                {installs === '' ? 'Save' : autoPass ? '✓ Save' : '✗ Save'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="qual-btn qual-pass" disabled={saving} onClick={() => save(true)} title="Pass" aria-label={`${check.title}: pass`}>✓</button>
              <button type="button" className="qual-btn qual-fail" disabled={saving} onClick={() => save(false)} title="Fail" aria-label={`${check.title}: fail`}>✗</button>
            </>
          )}
        </div>
      </div>
      {latest?.note && <div className="qual-row-note" style={{ opacity: stale ? 0.6 : 1 }}>“{latest.note}”</div>}

      {/* Question to ask, and what counts as a pass */}
      <div className="qual-row-prompt">{check.prompt}</div>
      <div className="qual-row-hint">Pass: {check.passHint}</div>

      <div className="qual-row-links">
        {showNote ? (
          <input autoFocus value={note} onChange={e => setNote(e.target.value)} placeholder="Note (saved with the next ✓ or ✗)"
            className="qual-note" />
        ) : (
          <button type="button" className="qual-link" onClick={() => setShowNote(true)}>+ note</button>
        )}
        {history.length > 0 && (
          <button type="button" className="qual-link" onClick={() => setShowHistory(s => !s)}>
            {showHistory ? '▾' : '▸'} History ({history.length})
          </button>
        )}
      </div>

      {showHistory && (
        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {history.map(h => (
            <div key={h.id} style={{ fontSize: 11.5, color: 'var(--text-body)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--text-light)', minWidth: 46 }}>{fmtDate(h.recorded_at)}</span>
              <span style={{ fontWeight: 600, color: h.passed ? 'var(--success)' : 'var(--error)' }}>{h.passed ? 'Pass' : 'Fail'}</span>
              {h.installs_per_month != null && <span>{h.installs_per_month}/mo</span>}
              {h.note && <span style={{ color: 'var(--text-body)' }}>“{h.note}”</span>}
              {who(h.recorded_by_email) && <span style={{ color: 'var(--text-muted)' }}>· {who(h.recorded_by_email)}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Read-only summary of the sales-call checks, shown in the Journal of an active client
// (the Discovery tab itself is hidden once a client is active).
export function DiscoverySummary({ clientId }) {
  const [latest, setLatest] = useState(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    supabase.from('qual_checks').select('*').eq('client_id', clientId)
      .order('recorded_at', { ascending: false })
      .then(({ data }) => {
        const m = {}
        ;(data || []).forEach(r => { if (!m[r.check_key]) m[r.check_key] = r })
        setLatest(m)
      })
  }, [clientId])
  if (!latest || Object.keys(latest).length === 0) return null
  return (
    <div style={{ background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '8px 10px' }}>
      <button type="button" className="qual-link" onClick={() => setOpen(o => !o)}
        style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-dark)' }}>
        {open ? '▾' : '▸'} From the sales calls (Discovery) <QualStatusBadge status={computeQualStatus(latest)} />
      </button>
      {open && (
        <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {QUAL_CHECKS.map(c => {
            const r = latest[c.key]
            return (
              <div key={c.key} style={{ fontSize: 12, color: 'var(--text-body)' }}>
                <b style={{ color: 'var(--link)', marginRight: 6 }}>{c.key}</b>{c.title}:{' '}
                {r ? (
                  <>
                    <b style={{ color: r.passed ? 'var(--success)' : 'var(--error)' }}>{r.passed ? 'Pass' : 'Fail'}</b>
                    {r.installs_per_month != null ? ` (${r.installs_per_month}/mo)` : ''}
                    {r.note ? ` · “${r.note}”` : ''}
                  </>
                ) : <span style={{ color: 'var(--text-muted)' }}>not recorded</span>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
