
// ════════════════════════════════════════════════════════════════════════════════════════
export function toISTDateStr(contactedAtString) {
  // Database stores timestamps as: "2026-08-12T18:34:15.287+05:30"
  // The date part is already in IST! Just extract it.
  // No need to create Date objects or add/subtract offsets.
  if (!contactedAtString) return null
  const datePart = contactedAtString.split('T')[0]  // "2026-08-12"
  return datePart
}

// ════════════════════════════════════════════════════════════════════════════════════════
export function MetricCard({ label, value, comparison, color = 'var(--text-dark)', trend = null, borderColor = 'var(--primary)' }) {
  return (
    <div style={{
      background: 'var(--bg-white)',
      border: '1px solid var(--border-light)',
      borderTop: `3px solid ${borderColor}`,
      borderRadius: 12,
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      minWidth: 140,
    }}>
      <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {label}
      </div>
      <div style={{ fontSize: 24, fontWeight: 800, color, lineHeight: 1.2 }}>
        {value}
      </div>
      {comparison && (
        <div style={{ fontSize: 12, color: trend === 'up' ? 'var(--success)' : trend === 'down' ? 'var(--error)' : 'var(--text-muted)' }}>
          {trend === 'up' && '↑ '}{trend === 'down' && '↓ '}{comparison}
        </div>
      )}
    </div>
  )
}
