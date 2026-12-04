import { describe, it, expect } from 'vitest'
import { revenueForMonth as dashboardRevenue } from '../src/utils/revenue'
import { revenueForMonth as telegramRevenue, MONTHLY_TARGET, targetLabel } from '../supabase/functions/_shared/revenue.ts'

// The dashboard and the Telegram report count revenue differently on purpose.
// These tests pin both rules so a change to either one is deliberate.

const deals = [
  { id: 'new1', created_at: '2026-12-02T10:00:00+05:30', deal_value: 50000 },
  { id: 'old1', created_at: '2026-10-15T10:00:00+05:30', deal_value: 30000 },
]
const payments = [
  { deal_id: 'old1', kind: 'recurring_period', amount: 5900, due_date: '2026-12-15', paid: false },
  { deal_id: 'old1', kind: 'first_month', amount: 1000, due_date: '2026-12-01', paid: true },
  { deal_id: 'old1', kind: 'recurring_period', amount: 0, due_date: '2026-12-20', paid: true, label: 'Void — duplicate' },
  { deal_id: 'old1', kind: 'adjustment', amount: 777, due_date: '2026-12-10', paid: true },
  { deal_id: 'old1', kind: 'recurring_period', amount: 5900, due_date: '2027-01-15', paid: false },
  { deal_id: 'new1', kind: 'first_month', amount: 2000, due_date: '2026-12-02', paid: true },
  { deal_id: 'gone', kind: 'recurring_period', amount: 999, due_date: '2026-12-05', paid: false },
]

describe('dashboard revenue (deals created + recurring bills DUE in the month)', () => {
  it('counts new deal value plus recurring bills due on older deals, paid or not', () => {
    const r = dashboardRevenue(deals, payments, '2026-12')
    expect(r.newValue).toBe(50000)
    expect(r.recurring).toBe(6900) // 5900 unpaid + 1000 paid; void, adjustment, new-deal and unknown-deal rows ignored
    expect(r.total).toBe(56900)
    expect(r.newDeals.map(d => d.id)).toEqual(['new1'])
  })
  it('empty month → 0', () => {
    expect(dashboardRevenue(deals, payments, '2026-08').total).toBe(0)
  })
})

// Minimal fake of the supabase-js query builder: records filters, resolves to { data }.
function fakeSupabase(tables) {
  return {
    from(table) {
      const filters = []
      const b = {
        select: () => b,
        eq: (c, v) => (filters.push(r => r[c] === v), b),
        gt: (c, v) => (filters.push(r => r[c] > v), b),
        gte: (c, v) => (filters.push(r => r[c] >= v), b),
        lt: (c, v) => (filters.push(r => r[c] < v), b),
        then: (res, rej) => Promise.resolve({ data: tables[table].filter(r => filters.every(f => f(r))) }).then(res, rej),
      }
      return b
    },
  }
}

describe('Telegram revenue (deals created + money RECEIVED in the month)', () => {
  const db = fakeSupabase({
    deals: [
      // created_at compared as UTC ISO strings, like Postgres timestamptz
      { id: 'new1', created_at: '2026-12-02T04:30:00.000Z', deal_value: 50000 },
      { id: 'edge', created_at: '2026-11-30T18:30:00.000Z', deal_value: 10000 }, // 00:00 IST 1 Dec → December
      { id: 'old1', created_at: '2026-10-15T04:30:00.000Z', deal_value: 30000 },
    ],
    payments: [
      { deal_id: 'old1', amount: 5900, paid: true, paid_at: '2026-12-15' },
      { deal_id: 'old1', amount: 5900, paid: false, paid_at: null },
      { deal_id: 'old1', amount: 0, paid: true, paid_at: '2026-12-20' },
      { deal_id: 'old1', amount: 4000, paid: true, paid_at: '2026-11-28' },
      { deal_id: 'new1', amount: 2000, paid: true, paid_at: '2026-12-02' },
    ],
  })
  it('counts new deals (IST month) plus payments received on older deals', async () => {
    expect(await telegramRevenue(db, '2026-12')).toBe(50000 + 10000 + 5900)
  })
  it('target is ₹2L', () => {
    expect(MONTHLY_TARGET).toBe(200000)
    expect(targetLabel()).toBe('₹2L')
  })
})
