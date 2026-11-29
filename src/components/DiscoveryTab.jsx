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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', paddingRight: 2 }}>
      {/* Status */}
      <div style={{ background: QUAL_STATUSES[status].bg, borderLeft: `3px solid ${QUAL_STATUSES[status].color}`, borderRadius: 8, padding: '10px 12px' }}>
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
      setNote(''); setInstalls('')
      await onRecorded()
    } catch (e) {
      onError(`Couldn’t save ${check.title}: ${e.message || e}`)
    } finally { setSaving(false) }
  }

  return (
    <div style={{ background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '10px 12px' }}>
      {/* Header: check name + latest result */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-dark)' }}>
          <span style={{ display: 'inline-block', width: 20, color: 'var(--primary)' }}>{check.key}</span>{check.title}
        </div>
        {latest ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: stale ? 0.5 : 1 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: latest.passed ? '#15803D' : '#B91C1C' }}>
              {latest.passed ? 'Pass' : 'Fail'}
              {isSize && latest.installs_per_month != null ? ` (${latest.installs_per_month}/mo)` : ''}
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--text-light)' }}>· {fmtDate(latest.recorded_at)}</span>
          </span>
        ) : (
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Not recorded</span>
        )}
      </div>
      {stale && <div style={{ fontSize: 11, color: '#B45309', marginTop: 2, textAlign: 'right' }}>Older than {STALE_AFTER_DAYS} days: re-check</div>}
      {latest?.note && <div style={{ fontSize: 12, color: 'var(--text-body)', marginTop: 4, opacity: stale ? 0.6 : 1 }}>“{latest.note}”</div>}

      {/* Prompt + pass hint for the caller */}
      <div style={{ fontSize: 11.5, color: 'var(--text-light)', marginTop: 6, lineHeight: 1.45 }}>{check.prompt}</div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.4 }}>Pass: {check.passHint}</div>

      {/* Inputs */}
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {isSize && (
          <input type="number" inputMode="numeric" min="0" value={installs} onChange={e => setInstalls(e.target.value)}
            placeholder="Installs/mo" style={{ width: 104, fontSize: 13, padding: '7px 8px' }} />
        )}
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="Note (optional)"
          style={{ flex: '1 1 140px', minWidth: 0, fontSize: 13, padding: '7px 8px' }} />
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
        {isSize ? (
          <button type="button" className="btn btn-sm" disabled={saving || installs === ''} onClick={() => save(autoPass)}
            style={{ flex: 1, minHeight: 36, fontWeight: 600,
              background: installs === '' ? 'var(--bg-light)' : autoPass ? '#E8F9EE' : '#FDECEC',
              color: installs === '' ? 'var(--text-muted)' : autoPass ? '#15803D' : '#B91C1C', border: '1px solid var(--border-light)' }}>
            {installs === '' ? 'Enter installs/month' : `Record → ${autoPass ? 'Pass' : 'Fail'}`}
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-sm" disabled={saving} onClick={() => save(true)}
              style={{ flex: 1, minHeight: 36, fontWeight: 600, background: '#E8F9EE', color: '#15803D', border: '1px solid #BBE5C8' }}>✓ Pass</button>
            <button type="button" className="btn btn-sm" disabled={saving} onClick={() => save(false)}
              style={{ flex: 1, minHeight: 36, fontWeight: 600, background: '#FDECEC', color: '#B91C1C', border: '1px solid #F3C4C4' }}>✗ Fail</button>
          </>
        )}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div style={{ marginTop: 6 }}>
          <button type="button" onClick={() => setShowHistory(s => !s)}
            style={{ background: 'none', border: 'none', padding: 0, fontSize: 11.5, color: 'var(--primary)', cursor: 'pointer' }}>
            {showHistory ? '▾' : '▸'} History ({history.length})
          </button>
          {showHistory && (
            <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
              {history.map(h => (
                <div key={h.id} style={{ fontSize: 11.5, color: 'var(--text-body)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-light)', minWidth: 46 }}>{fmtDate(h.recorded_at)}</span>
                  <span style={{ fontWeight: 600, color: h.passed ? '#15803D' : '#B91C1C' }}>{h.passed ? 'Pass' : 'Fail'}</span>
                  {h.installs_per_month != null && <span>{h.installs_per_month}/mo</span>}
                  {h.note && <span style={{ color: 'var(--text-body)' }}>“{h.note}”</span>}
                  {who(h.recorded_by_email) && <span style={{ color: 'var(--text-muted)' }}>· {who(h.recorded_by_email)}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
