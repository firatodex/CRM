// Company journal: categories and the automatic payment-behaviour summary.
// Pinned by tests/journal.test.js.

export const JOURNAL_CATEGORIES = [
  { key: 'good', label: 'Good to know', icon: '👍' },
  { key: 'problem', label: 'Problem / friction', icon: '⚠️' },
  { key: 'lesson', label: 'Lesson learned', icon: '💡' },
  { key: 'payment', label: 'Payment behaviour', icon: '💰' },
  { key: 'people', label: 'Relationship / people', icon: '🤝' },
  { key: 'upsell', label: 'Upsell chance', icon: '📈' },
  { key: 'note', label: 'Note', icon: '📝' },
]
export const categoryOf = key => JOURNAL_CATEGORIES.find(c => c.key === key) || JOURNAL_CATEGORIES.at(-1)

const days = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000)
const isVoid = p => Number(p.amount) === 0 || /^void/i.test(p.label || '')

/**
 * From the client's payments (voids ignored):
 * paidCount, onTime (paid on/before due), avgDaysLate (over late ones), overdueCount (unpaid, past due),
 * and a one-line label.
 */
export function paymentBehaviour(payments, today) {
  const real = (payments || []).filter(p => !isVoid(p) && p.due_date)
  const paid = real.filter(p => p.paid && p.paid_at)
  const lates = paid.map(p => days(p.due_date, String(p.paid_at).slice(0, 10))).filter(d => d > 0)
  const overdue = real.filter(p => !p.paid && p.due_date < today)
  const onTime = paid.length - lates.length
  const avgDaysLate = lates.length ? Math.round(lates.reduce((s, d) => s + d, 0) / lates.length) : 0
  let label
  if (!real.length) label = 'No payments yet'
  else if (overdue.length) label = `${overdue.length} overdue now`
  else if (!paid.length) label = 'Nothing due yet'
  else if (!lates.length) label = `Always on time (${paid.length} paid)`
  else label = `${onTime} of ${paid.length} on time · late ones avg ${avgDaysLate} days`
  return { paidCount: paid.length, onTime, avgDaysLate, overdueCount: overdue.length, label, tone: overdue.length ? 'bad' : lates.length > onTime ? 'warn' : 'good' }
}
