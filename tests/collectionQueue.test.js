import { describe, it, expect } from 'vitest'
import {
  addDaysIso, daysUntil, dueStatus, buildCollectionQueue,
  filterCollectionQueue, summarizeCollectionQueue,
} from '../src/utils/collectionQueue'

// Tests run in IST (see vitest.config.js).
const today = '2026-12-04'
const clients = [{ id: 'c1', name: 'Sun Power', company: 'Sun Power EPC' }, { id: 'c2', name: 'Ravi Solar' }]
const deals = [
  { id: 'd1', client_id: 'c1', pricing_model: 'recurring', billing_cadence: '1m', next_reminder_at: '2026-12-01', net_price: 5000 },
  { id: 'd2', client_id: 'c2', pricing_model: 'one_time', deal_value: 40000 },
  { id: 'd3', client_id: 'c2', pricing_model: 'recurring', billing_cadence: '3m', next_reminder_at: '2027-02-01', net_price: 9000 },
]
const payments = [
  { id: 'p1', deal_id: 'd2', amount: 20000, paid: false, due_date: '2026-11-20', label: 'Advance' },
  { id: 'p2', deal_id: 'd2', amount: 20000, paid: true, due_date: '2026-11-01' },
  { id: 'p3', deal_id: 'd2', amount: 7000, paid: false, due_date: '2026-12-08' },
  { id: 'p4', deal_id: 'd2', amount: 3000, paid: false, due_date: '2027-01-30' },
  { id: 'p5', deal_id: 'd2', amount: 1000, paid: false, due_date: null },
]

describe('day helpers', () => {
  it('daysUntil counts whole days', () => {
    expect(daysUntil('2026-12-11', today)).toBe(7)
    expect(daysUntil('2026-12-01', today)).toBe(-3)
    expect(daysUntil(null, today)).toBe(null)
  })
  it('dueStatus buckets', () => {
    expect(dueStatus('2026-12-01', today).key).toBe('overdue')
    expect(dueStatus(today, today).key).toBe('today')
    expect(dueStatus('2026-12-11', today).key).toBe('soon')
    expect(dueStatus('2026-12-12', today).key).toBe('upcoming')
    expect(dueStatus(null, today).key).toBe('open')
  })

  // KNOWN BUG (left unchanged on purpose — fixing it changes what the Payments/Today screens show):
  // addDaysIso converts local midnight to UTC, so in IST it lands one day early.
  // Effect: the 7-day queue really covers 6 days, and the Today view (horizon 0) uses
  // "yesterday" as its cut-off, so bills due TODAY are left out. Remove `.fails` once fixed.
  it.fails('addDaysIso adds days in IST (currently one day short)', () => {
    expect(addDaysIso('2026-12-04', 1)).toBe('2026-12-05')
  })
  it.fails('Today view (horizon 0) includes a bill due today (currently left out)', () => {
    const q = buildCollectionQueue({ payments: [{ id: 't', deal_id: 'd2', amount: 1, paid: false, due_date: today }], deals, clients, today, horizonDays: 0 })
    expect(q.map(i => i.key)).toContain('pay-t')
  })
  it('documents current behaviour of addDaysIso in IST', () => {
    expect(addDaysIso('2026-12-04', 1)).toBe('2026-12-04')
  })
})

describe('buildCollectionQueue', () => {
  const q = buildCollectionQueue({ payments, deals, clients, today, horizonDays: 7 })

  it('includes unpaid bills and due renewals in the horizon, sorted by due date', () => {
    expect(q.map(i => i.key)).toEqual(['pay-p1', 'renew-d1', 'pay-p3', 'pay-p5'])
  })
  it('skips paid bills, far-future bills and far-future renewals', () => {
    const keys = q.map(i => i.key)
    expect(keys).not.toContain('pay-p2')
    expect(keys).not.toContain('pay-p4')
    expect(keys).not.toContain('renew-d3')
  })
  it('renewal amount is the net price', () => {
    expect(q.find(i => i.key === 'renew-d1').amount).toBe(5000)
  })
  it('summarises totals and overdue', () => {
    expect(summarizeCollectionQueue(q, today)).toEqual({ count: 4, amount: 33000, overdueCount: 2, overdueAmount: 25000 })
  })
  it('filters by aging and search', () => {
    expect(filterCollectionQueue(q, { aging: 'overdue', today }).map(i => i.key)).toEqual(['pay-p1', 'renew-d1'])
    expect(filterCollectionQueue(q, { aging: 'actionable', today }).map(i => i.key)).toEqual(['pay-p1', 'renew-d1', 'pay-p5'])
    expect(filterCollectionQueue(q, { search: 'sun power', today }).map(i => i.key)).toEqual(['renew-d1'])
  })
})
