import { formatDisplayDate } from '../../utils'

function daysRemaining(fromDate, totalDays) {
  if (!fromDate) return null
  const end = new Date(fromDate)
  end.setDate(end.getDate() + totalDays)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((end - today) / (1000 * 60 * 60 * 24))
}

export function CountdownBar({ label, fromDate, totalDays, color }) {
  const remaining = daysRemaining(fromDate, totalDays)
  const elapsed = totalDays - (remaining > 0 ? remaining : 0)
  const pct = Math.min(100, Math.round((elapsed / totalDays) * 100))
  const expired = remaining !== null && remaining <= 0
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{label}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: expired ? 'var(--text-muted)' : remaining <= 7 ? 'var(--error)' : color }}>
          {expired ? 'Expired' : `${remaining}d left`}
        </span>
      </div>
      <div style={{ height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', borderRadius: 3, width: `${pct}%`, background: expired ? 'var(--border)' : color, transition: 'width 0.3s' }} />
      </div>
    </div>
  )
}


/** Delivered toggle plus the 30-day changes and 90-day support windows. */
export function DeliverySection({ deal, onMarkDelivered, onUndoDelivered }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 10 }}>
        Delivery & Support
      </div>

      {deal.product_sold && (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
          Product: <span style={{ fontWeight: 600, color: 'var(--text)' }}>{deal.product_sold}</span>
        </div>
      )}

      {!deal.delivery_status ? (
        <button
          onClick={onMarkDelivered}
          style={{
            width: '100%', padding: '10px 0', borderRadius: 8, border: '1.5px dashed var(--border)',
            background: 'var(--bg-light)', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            color: 'var(--text-muted)', marginBottom: 12
          }}
        >
          ✓ Mark as Delivered
        </button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, padding: '8px 12px', borderRadius: 8, background: 'var(--success-bg)', border: '1px solid var(--success)' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--success)' }}>✓ Delivered</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {deal.delivered_at ? formatDisplayDate(deal.delivered_at) : ''}
            </div>
          </div>
          <button onClick={onUndoDelivered} style={{ fontSize: 11.5, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}>Undo</button>
        </div>
      )}

      {deal.delivery_status && deal.delivered_at && (
        <div>
          <CountdownBar label="🔧 Changes window" fromDate={deal.delivered_at} totalDays={30} color="var(--warning)" />
          <CountdownBar label="💬 Support window" fromDate={deal.delivered_at} totalDays={90} color="var(--blue)" />
        </div>
      )}
    </div>
  )
}

/** Onboarding checklist for a won client (steps are created with the payment plan). */
export function OnboardingSection({ steps, onToggle, onUpdate }) {
  const stepsCompleted = steps.filter(s => s.completed).length
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Onboarding
          {steps.length > 0 && (
            <span style={{ marginLeft: 6, color: stepsCompleted === steps.length ? 'var(--success)' : 'var(--link)' }}>
              {stepsCompleted}/{steps.length}
            </span>
          )}
        </div>
      </div>

      {steps.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '12px 0' }}>
          Add a payment plan to auto-create onboarding steps.
        </div>
      ) : (
        <>
          {steps.map((step, idx) => (
            <div key={step.id} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '6px 8px', borderRadius: 6, marginBottom: 4,
              background: step.completed ? 'var(--success-bg)' : 'var(--bg-white)',
              border: '1px solid',
              borderColor: step.completed ? 'var(--success)' : 'var(--border-light)',
            }}>
              <button
                onClick={() => onToggle(step)}
                style={{
                  width: 18, height: 18, borderRadius: '50%', flexShrink: 0, cursor: 'pointer',
                  background: step.completed ? 'var(--success)' : 'none',
                  border: `2px solid ${step.completed ? 'var(--success)' : 'var(--border)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {step.completed && <span style={{ color: '#fff', fontSize: 11.5, lineHeight: 1 }}>✓</span>}
              </button>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', width: 16, flexShrink: 0 }}>{idx + 1}</span>
              <input
                value={step.step_label}
                onChange={e => onUpdate(step.id, 'step_label', e.target.value)}
                style={{
                  flex: 1, fontSize: 12, border: 'none', background: 'transparent',
                  fontFamily: 'var(--font)', fontWeight: 500,
                  color: step.completed ? 'var(--text-muted)' : 'var(--text-dark)',
                  textDecoration: step.completed ? 'line-through' : 'none',
                }}
              />
              <input
                type="date"
                value={step.due_date || ''}
                onChange={e => onUpdate(step.id, 'due_date', e.target.value)}
                style={{ fontSize: 11.5, border: 'none', background: 'transparent', color: 'var(--text-muted)', fontFamily: 'var(--font)' }}
              />
            </div>
          ))}

          <div style={{ marginTop: 8, height: 4, background: 'var(--border-light)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 2,
              background: stepsCompleted === steps.length ? 'var(--success)' : 'var(--selected)',
              width: `${steps.length ? (stepsCompleted / steps.length) * 100 : 0}%`,
              transition: 'width 0.3s ease',
            }} />
          </div>
        </>
      )}
    </div>
  )
}
