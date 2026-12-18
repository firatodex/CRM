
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
export function MetricCard({ label, value, comparison, color = 'var(--text-dark)', trend = null, borderColor = 'var(--navy)' }) {
  return (
    <div className="kpi" style={{ borderTopColor: borderColor }}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value" style={{ color }}>{value}</div>
      {comparison && (
        <div className={`kpi-note ${trend ? `kpi-${trend}` : ''}`}>
          {trend === 'up' && '↑ '}{trend === 'down' && '↓ '}{comparison}
        </div>
      )}
    </div>
  )
}
