// Dashboard revenue rule (scoreboard + revenue chart).
//
// NOTE: this is NOT the same rule as the Telegram report (supabase/functions/_shared/revenue.ts):
//   Dashboard: deals created in the month + recurring bills DUE in the month (paid or not).
//   Telegram:  deals created in the month + payments actually RECEIVED in the month on older deals.
// Both rules are pinned by tests/revenue.test.js so any change is deliberate.

// Revenue booked in a month ('YYYY-MM'): value of deals closed that month
// + recurring bills for that month from deals closed earlier. Used by the scoreboard and the chart.
export function revenueForMonth(deals, payments, month) {
  const monthOf = v => (v ? String(v).split('T')[0].slice(0, 7) : '')
  const newDeals = deals.filter(d => monthOf(d.created_at) === month)
  const newIds = new Set(newDeals.map(d => d.id))
  const dealIds = new Set(deals.map(d => d.id))
  const bills = payments.filter(p =>
    ['recurring_period', 'first_month'].includes(p.kind)
    && Number(p.amount) > 0
    && monthOf(p.due_date) === month
    && dealIds.has(p.deal_id)
    && !newIds.has(p.deal_id))
  const newValue = newDeals.reduce((s, d) => s + (Number(d.deal_value) || 0), 0)
  const recurring = bills.reduce((s, p) => s + (Number(p.amount) || 0), 0)
  return { total: newValue + recurring, newDeals, newValue, recurring }
}
