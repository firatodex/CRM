import { formatCurrency, formatDisplayDate } from '../../utils'
import { cadenceLabel } from '../../utils/paymentMath'
import { daysUntil } from '../../utils/collectionQueue'

export function PlansTable({ rows, today, onOpenClient, onEditPlan }) {
  if (!rows.length) {
    return (
      <EmptyState
        title="No plans match"
        text="Try clearing search or More filters. Or add a plan from Need a plan."
      />
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
        Commercial terms directory. To collect money, use Collections.
      </p>
      {rows.map(({ deal, client, model, unpaidBalance, hasOverduePayment, reminderOverdue }) => {
        const renewsOn = deal.next_reminder_at
        const days = daysUntil(renewsOn, today)
        const isRecurring = model === 'recurring'
        return (
          <div
            key={deal.id}
            className="pay-plan-card"
            style={{
              border: '1px solid var(--border)',
              borderRadius: 14,
              background: 'var(--bg-white)',
              padding: '14px 16px',
              display: 'grid',
              gridTemplateColumns: '1.4fr 1fr 1fr auto',
              gap: 14,
              alignItems: 'center',
            }}
          >
            <div>
              <button type="button" onClick={() => onOpenClient?.(client)} style={{ ...linkBtn, marginBottom: 4 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{client?.name || '—'}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{client?.company || '—'}</div>
              </button>
              <div style={{ fontSize: 13, fontWeight: 650, marginTop: 4, color: 'var(--text)' }}>
                {deal.product_sold || (isRecurring ? 'Recurring plan' : 'One-time plan')}
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                <Pill
                  color={isRecurring ? 'var(--blue)' : 'var(--text-body)'}
                  bg={isRecurring ? 'var(--blue-tint)' : 'var(--bg-light)'}
                >
                  {isRecurring ? 'Recurring' : 'One-time'}
                </Pill>
                <StatusPill overdue={hasOverduePayment || reminderOverdue} unpaid={unpaidBalance > 0} />
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                Net
              </div>
              <div style={{ fontSize: 18, fontWeight: 750, marginTop: 2 }}>
                {formatCurrency(deal.net_price ?? deal.deal_value)}
              </div>
              {isRecurring && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {formatCurrency(deal.net_monthly_price)}/mo · {cadenceLabel(deal.billing_cadence, deal.custom_interval_months)}
                </div>
              )}
              {unpaidBalance > 0 && (
                <div style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 650, marginTop: 4 }}>
                  Unpaid {formatCurrency(unpaidBalance)}
                </div>
              )}
            </div>

            <div>
              {isRecurring ? (
                <>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                    Renews on
                  </div>
                  <div style={{
                    fontSize: 15, fontWeight: 750, marginTop: 2,
                    color: reminderOverdue ? 'var(--error)' : days === 0 ? 'var(--warning)' : 'var(--text)',
                  }}>
                    {formatDisplayDate(renewsOn)}
                  </div>
                  <div style={{ fontSize: 12, color: reminderOverdue ? 'var(--error)' : 'var(--text-muted)', marginTop: 2 }}>
                    {!renewsOn ? 'No renewal date set'
                      : reminderOverdue ? `Overdue by ${Math.abs(days)}d`
                      : days === 0 ? 'Due today'
                      : days > 0 ? `In ${days} day${days === 1 ? '' : 's'}`
                      : ''}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                    Close date
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 650, marginTop: 2 }}>
                    {formatDisplayDate(deal.billing_start_date || deal.subscription_start)}
                  </div>
                </>
              )}
            </div>

            <div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEditPlan?.(client, deal)}>
                Edit plan
              </button>
            </div>
          </div>
        )
      })}
      <style>{`
        @media (max-width: 820px) {
          .pay-plan-card { grid-template-columns: 1fr !important; }
        }
      `}</style>
      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
        {rows.length} plan{rows.length === 1 ? '' : 's'}
      </div>
    </div>
  )
}

export function HistoryTable({ rows, today, onOpenClient, onToggleStatus, statusBusyId }) {
  if (!rows.length) {
    return (
      <EmptyState
        title="No payment history"
        text="Marked-paid amounts show up here. You can Undo from a row if needed."
      />
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rows.map(({ payment, client, deal }) => {
        const overdue = !payment.paid && payment.due_date && payment.due_date < today
        const isCredit = Number(payment.amount) < 0
        const busy = statusBusyId === payment.id
        return (
          <div
            key={payment.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto auto',
              gap: 12,
              alignItems: 'center',
              padding: '12px 14px',
              borderRadius: 12,
              border: '1px solid var(--border)',
              background: payment.paid ? 'var(--bg-white)' : overdue ? 'var(--error-bg)' : 'var(--bg-white)',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <button type="button" onClick={() => onOpenClient?.(client)} style={linkBtn}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{client?.name || '—'}</div>
              </button>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {payment.label || 'Payment'}
                {payment.kind ? ` · ${payment.kind === 'adjustment' && isCredit ? 'credit' : (payment.kind || '').replace('_', ' ')}` : ''}
              </div>
              <div style={{ fontSize: 11.5, color: overdue ? 'var(--error)' : 'var(--text-muted)', marginTop: 2 }}>
                {payment.paid
                  ? `Paid ${formatDisplayDate(payment.paid_at)}`
                  : `Due ${formatDisplayDate(payment.due_date)}${overdue ? ' · overdue' : ''}`}
              </div>
            </div>

            <div style={{
              fontWeight: 750, fontSize: 15, textAlign: 'right',
              color: isCredit ? 'var(--warning)' : payment.paid ? 'var(--success)' : 'var(--text)',
            }}>
              {formatCurrency(payment.amount)}
            </div>

            {payment.paid ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onToggleStatus?.(payment)}
                style={{
                  background: 'none', border: 'none', cursor: busy ? 'wait' : 'pointer',
                  fontSize: 12, color: 'var(--text-muted)', textDecoration: 'underline',
                  whiteSpace: 'nowrap', padding: '4px 2px',
                }}
              >
                Undo
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => onToggleStatus?.(payment)}
                style={{ whiteSpace: 'nowrap' }}
              >
                {busy ? '…' : 'Mark paid'}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function MissingTable({ rows, onOpenClient, onAddPlan }) {
  if (!rows.length) {
    return (
      <EmptyState
        title="Every active client has a plan"
        text="Nice — nothing left to set up here."
      />
    )
  }
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', background: 'var(--bg-white)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ background: 'var(--bg-light)', textAlign: 'left' }}>
            <Th>Client</Th>
            <Th>Company</Th>
            <Th>Potential</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {rows.map(client => (
            <tr key={client.id} style={{ borderTop: '1px solid var(--border-light)' }}>
              <Td>
                <button type="button" onClick={() => onOpenClient?.(client)} style={linkBtn}>
                  {client.name}
                </button>
              </Td>
              <Td>{client.company || '—'}</Td>
              <Td>{formatCurrency(client.potential_revenue)}</Td>
              <Td>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onAddPlan?.(client)}>
                  Add plan
                </button>
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function StatusPill({ overdue, unpaid }) {
  if (overdue) return <Pill color="var(--error)" bg="var(--error-bg)">Overdue</Pill>
  if (unpaid) return <Pill color="var(--warning)" bg="var(--warning-bg)">Open</Pill>
  return <Pill color="var(--success)" bg="var(--success-bg)">Settled</Pill>
}

export function Pill({ children, color, bg }) {
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 999,
      fontSize: 11.5,
      fontWeight: 700,
      color,
      background: bg,
    }}>
      {children}
    </span>
  )
}

export function EmptyState({ title, text }) {
  return (
    <div className="collection-empty">
      {title && <div className="collection-empty-title">{title}</div>}
      {text && <div className="collection-empty-hint">{text}</div>}
    </div>
  )
}

export function Th({ children }) {
  return (
    <th style={{ padding: '10px 12px', fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
      {children}
    </th>
  )
}

export function Td({ children, style }) {
  return <td style={{ padding: '10px 12px', verticalAlign: 'top', ...style }}>{children}</td>
}

export const linkBtn = {
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  textAlign: 'left',
  color: 'inherit',
  font: 'inherit',
}
