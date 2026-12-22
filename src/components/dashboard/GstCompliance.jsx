import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { gstSummary } from '../../utils/gstSummary'

// GST filings and payments, month by month, from the gst_compliance view.
// Filled by the CA (GST Desk) and by the daily Gmail sync of GST portal emails.
const STATUS = {
  on_time: { label: 'On time', color: 'var(--success)', bg: 'var(--success-bg)' },
  late: { label: 'Late', color: 'var(--error)', bg: 'var(--error-bg)' },
  overdue: { label: 'Overdue', color: 'var(--error)', bg: 'var(--error-bg)' },
  paid_not_filed: { label: 'Paid, not filed', color: 'var(--warning)', bg: 'var(--warning-bg)' },
  paid_not_filed_overdue: { label: 'Paid, filing overdue', color: 'var(--error)', bg: 'var(--error-bg)' },
  pending: { label: 'Pending', color: 'var(--warning)', bg: 'var(--warning-bg)' },
  optional: { label: 'Optional', color: 'var(--text-light)', bg: 'var(--surface2)' },
  skipped: { label: 'Skipped (optional)', color: 'var(--text-light)', bg: 'var(--surface2)' },
}

const monthName = p => new Date(`${p}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
const day = d => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '')
const inr = n => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

export function GstCompliance() {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    supabase.from('gst_compliance').select('*').order('period', { ascending: false }).order('due', { ascending: true })
      .then(({ data, error }) => setRows(error ? [] : data || []))
  }, [])
  if (!rows || rows.length === 0) return null

  const { onTime, total, open } = gstSummary(rows)
  const recent = [...open, ...rows.filter(r => !open.includes(r))].slice(0, Math.max(6, open.length))

  return (
    <div className="dash-card">
      <div className="dash-card-title">GST filings and payments</div>
      <div className="dash-card-sub">
        On time {onTime} of {total} since registration
        {open.length > 0 && <> · <b style={{ color: open.some(r => r.status.includes('overdue')) ? 'var(--error)' : 'var(--warning)' }}>{open.length} open</b></>}
        {' '}· updated daily from the GST portal emails and the CA's GST Desk
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        {recent.map(r => {
          const s = STATUS[r.status] || STATUS.pending
          const waiting = ['pending', 'overdue', 'paid_not_filed', 'paid_not_filed_overdue'].includes(r.status)
          return (
            <div key={`${r.period}-${r.form}`} className="gst-row"
              style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 10, alignItems: 'center', padding: '9px 12px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--text1)' }}>{monthName(r.period)} · {r.form}</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', fontVariantNumeric: 'tabular-nums' }}>
                  Due {day(r.due)}
                  {r.done_on && <> · done {day(r.done_on)}</>}
                  {r.arn && <> · ARN {r.arn}</>}
                  {r.pays_tax && r.tax_paid != null && <> · paid {inr(r.tax_paid)}</>}
                  {r.pays_tax && r.tax_paid == null && r.tax_on_invoices != null && <> · GST on invoices {inr(r.tax_on_invoices)}</>}
                </div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, padding: '3px 9px', borderRadius: 999, color: s.color, background: s.bg, whiteSpace: 'nowrap' }}>
                {s.label}{waiting && r.days_left >= 0 ? ` · ${r.days_left === 0 ? 'today' : `${r.days_left}d`}` : ''}{waiting && r.days_left < 0 ? ` · ${-r.days_left}d` : ''}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
