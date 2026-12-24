import { useState } from 'react'

// Building blocks shared by the Settings screens.
export function Section({ title, hint, children }) {
  return (
    <section className="settings-section" style={{ background: 'var(--bg-white)', border: '1px solid var(--border-light)', borderRadius: 12, padding: 18 }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{title}</h3>
      {hint && <div style={{ fontSize: 12.5, color: 'var(--text-light)', marginBottom: 12 }}>{hint}</div>}
      {children}
    </section>
  )
}

export function useSaver(onSave) {
  const [state, setState] = useState(null) // null | 'saving' | 'saved' | Error message
  const run = async v => {
    setState('saving')
    try { await onSave(v); setState('saved'); setTimeout(() => setState(null), 1500) } catch (e) { setState(e.message || 'Failed') }
  }
  const label = state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved ✓' : 'Save'
  const error = state && !['saving', 'saved'].includes(state) ? state : null
  return { run, label, error, busy: state === 'saving' }
}

export function Field({ label, children, wide }) {
  return <div className="field" style={wide ? { gridColumn: '1 / -1' } : null}><label>{label}</label>{children}</div>
}

export function SaveRow({ sv, onClick, disabled, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
      <button className="btn btn-primary btn-sm" disabled={disabled || sv.busy} onClick={onClick}>{sv.label === 'Save' && label ? label : sv.label}</button>
      {sv.error && <span style={{ color: 'var(--error)', fontSize: 12.5 }}>{sv.error}</span>}
    </div>
  )
}

export const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0 14px' }
