import { describe, it, expect } from 'vitest'
import { revenueForMonth as dashboardRevenue } from '../src/utils/revenue'
import { revenueForMonth as telegramRevenue, MONTHLY_TARGET, targetLabel } from '../supabase/functions/_shared/revenue.ts'

// One revenue rule everywhere: one-time deals count their FULL price in the month closed;
// recurring deals count only money RECEIVED in the month.
// The dashboard (src/utils/revenue.js) and the Telegram report (_shared/revenue.ts) must agree.

// Timestamps as the database returns them (it runs in Asia/Kolkata).
const deals = [
  { id: 'new1', created_at: '2026-12-02T10:00:00+05:30', deal_value: 50000, pricing_model: 'one_time' },
  { id: 'edge', created_at: '2026-12-01T00:00:00+05:30', deal_value: 10000, pricing_model: null },      // first minute of December IST; null = one-time
  { id: 'nov', created_at: '2026-11-30T23:59:00+05:30', deal_value: 7000, pricing_model: 'one_time' },  // last minute of November IST
  { id: 'old1', created_at: '2026-10-15T10:00:00+05:30', deal_value: 30000, pricing_model: 'one_time' },
  { id: 'rec', created_at: '2026-12-05T10:00:00+05:30', deal_value: 5900, pricing_model: 'recurring' },
  { id: 'recOld', created_at: '2026-10-01T10:00:00+05:30', deal_value: 5900, pricing_model: 'recurring' },
]
const payments = [
  { deal_id: 'old1', amount: 5900, paid: true, paid_at: '2026-12-15' },        // one-time balance: never counted again
  { deal_id: 'nov', amount: 1500, paid: true, paid_at: '2026-12-03' },         // one-time balance: no
  { deal_id: 'new1', amount: 25000, paid: true, paid_at: '2026-12-02' },       // advance: already in full price
  { deal_id: 'rec', amount: 5900, paid: true, paid_at: '2026-12-05' },         // recurring received: counts
  { deal_id: 'rec', amount: 5900, paid: false, paid_at: null, due_date: '2026-12-20' }, // unpaid: no
  { deal_id: 'recOld', amount: 5900, paid: true, paid_at: '2026-12-01' },      // recurring received: counts
  { deal_id: 'recOld', amount: 0, paid: true, paid_at: '2026-12-20', label: 'Void — duplicate' }, // void: no
  { deal_id: 'recOld', amount: 5900, paid: true, paid_at: '2026-11-01' },      // November
]
const EXPECTED_DEC = 50000 + 10000 + 5900 + 5900

describe('dashboard revenue', () => {
  it('one-time full price + recurring money received', () => {
    const r = dashboardRevenue(deals, payments, '2026-12')
    expect(r.oneTimeValue).toBe(60000)
    expect(r.recurringReceived).toBe(11800)
    expect(r.total).toBe(EXPECTED_DEC)
    expect(r.newDeals.map(d => d.id)).toEqual(['new1', 'edge', 'rec'])
    expect(r.oneTimeDeals.map(d => d.id)).toEqual(['new1', 'edge'])
  })
  it('November', () => {
    expect(dashboardRevenue(deals, payments, '2026-11').total).toBe(7000 + 5900)
  })
  it('empty month → 0', () => {
    expect(dashboardRevenue(deals, payments, '2026-08').total).toBe(0)
  })
})

// Minimal fake of the supabase-js query builder. Postgres compares timestamptz as instants,
// so the fake compares created_at as Dates; paid_at is a plain date column.
function fakeSupabase(tables) {
  const val = (c, v) => (c === 'created_at' ? new Date(v).getTime() : v)
  return {
    from(table) {
      const filters = []
      const b = {
        select: () => b,
        eq: (c, v) => (filters.push(r => r[c] === v), b),
        gt: (c, v) => (filters.push(r => r[c] > v), b),
        gte: (c, v) => (filters.push(r => r[c] != null && val(c, r[c]) >= val(c, v)), b),
        lt: (c, v) => (filters.push(r => r[c] != null && val(c, r[c]) < val(c, v)), b),
        then: (res, rej) => Promise.resolve({ data: tables[table].filter(r => filters.every(f => f(r))) }).then(res, rej),
      }
      return b
    },
  }
}

describe('Telegram revenue agrees with the dashboard', () => {
  const db = fakeSupabase({ deals, payments })
  it('December', async () => {
    expect(await telegramRevenue(db, '2026-12')).toBe(EXPECTED_DEC)
    expect(await telegramRevenue(db, '2026-12')).toBe(dashboardRevenue(deals, payments, '2026-12').total)
  })
  it('November', async () => {
    expect(await telegramRevenue(db, '2026-11')).toBe(dashboardRevenue(deals, payments, '2026-11').total)
  })
  it('target is ₹2L', () => {
    expect(MONTHLY_TARGET).toBe(200000)
    expect(targetLabel()).toBe('₹2L')
  })
})
