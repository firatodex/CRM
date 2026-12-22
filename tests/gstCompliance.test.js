import { describe, it, expect } from 'vitest'
import { gstSummary } from '../src/utils/gstSummary.js'

describe('gstSummary', () => {
  const rows = [
    { period: '2026-11', form: 'PMT-06', status: 'pending', optional: false },
    { period: '2026-11', form: 'IFF', status: 'on_time', optional: true },
    { period: '2026-10', form: 'PMT-06', status: 'on_time', optional: false },
    { period: '2026-09', form: 'GSTR-3B', status: 'late', optional: false },
    { period: '2026-09', form: 'GSTR-1', status: 'overdue', optional: false },
  ]
  it('counts only required, finished filings in the on-time record', () => {
    const s = gstSummary(rows)
    expect(s.onTime).toBe(1)
    expect(s.total).toBe(2)
  })
  it('lists pending and overdue items as open', () => {
    expect(gstSummary(rows).open.map(r => r.form)).toEqual(['PMT-06', 'GSTR-1'])
  })
})
