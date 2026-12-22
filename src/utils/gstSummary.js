// On-time record and open items for the GST compliance card.
export function gstSummary(rows) {
  const counted = rows.filter(r => !r.optional && ['on_time', 'late'].includes(r.status))
  const onTime = counted.filter(r => r.status === 'on_time').length
  const open = rows.filter(r => ['pending', 'overdue', 'paid_not_filed', 'paid_not_filed_overdue'].includes(r.status))
  return { onTime, total: counted.length, open }
}
