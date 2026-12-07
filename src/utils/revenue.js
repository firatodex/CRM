// Monthly revenue — ONE rule, shared by the dashboard (scoreboard + chart) and the
// Telegram report (supabase/functions/_shared/revenue.ts):
//
//   One-time deals:  the FULL deal price, counted in the month the deal was closed (created_at),
//                    whatever has been collected so far. Later instalments are not counted again.
//   Recurring deals: only money actually RECEIVED that month (paid, amount > 0, paid_at in the month).
//
// A deal is recurring when pricing_model === 'recurring'; anything else is one-time.
// Unpaid bills never count. Voided bills (amount 0) add nothing. Amounts are gross (incl. GST).
// Months are IST: the database runs in Asia/Kolkata, so timestamps arrive as "...+05:30" and
// their date part is already the IST date. tests/revenue.test.js checks both copies agree.

const monthOf = v => (v ? String(v).split('T')[0].split(' ')[0].slice(0, 7) : '')
export const isRecurring = d => d?.pricing_model === 'recurring'

export function revenueForMonth(deals, payments, month) {
  const all = deals || []
  const recurringIds = new Set(all.filter(isRecurring).map(d => d.id))
  // Deals closed this month (both kinds) — used for deal counts
  const newDeals = all.filter(d => monthOf(d.created_at) === month)
  const oneTimeDeals = newDeals.filter(d => !isRecurring(d))
  const oneTimeValue = oneTimeDeals.reduce((s, d) => s + (Number(d.deal_value) || 0), 0)
  const recurringReceived = (payments || [])
    .filter(p => recurringIds.has(p.deal_id) && p.paid && Number(p.amount) > 0 && monthOf(p.paid_at) === month)
    .reduce((s, p) => s + (Number(p.amount) || 0), 0)
  return { total: oneTimeValue + recurringReceived, newDeals, oneTimeDeals, oneTimeValue, recurringReceived }
}
