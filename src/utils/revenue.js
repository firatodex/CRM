// Monthly revenue — ONE rule, shared by the dashboard (scoreboard + chart) and the
// Telegram report (supabase/functions/_shared/revenue.ts):
//
//   value of deals created that month
// + money actually RECEIVED that month (paid, amount > 0, paid_at in the month) on deals created earlier.
//
// Unpaid bills never count. Voided bills (amount 0) add nothing. Amounts are gross (incl. GST).
// Months are IST: the database runs in Asia/Kolkata, so timestamps arrive as "...+05:30" and
// their date part is already the IST date. tests/revenue.test.js checks both copies agree.

const monthOf = v => (v ? String(v).split('T')[0].split(' ')[0].slice(0, 7) : '')

export function revenueForMonth(deals, payments, month) {
  const newDeals = (deals || []).filter(d => monthOf(d.created_at) === month)
  const newIds = new Set(newDeals.map(d => d.id))
  const received = (payments || []).filter(p =>
    p.paid
    && Number(p.amount) > 0
    && monthOf(p.paid_at) === month
    && !newIds.has(p.deal_id))
  const newValue = newDeals.reduce((s, d) => s + (Number(d.deal_value) || 0), 0)
  const receivedOnOlder = received.reduce((s, p) => s + (Number(p.amount) || 0), 0)
  return { total: newValue + receivedOnOlder, newDeals, newValue, receivedOnOlder }
}
