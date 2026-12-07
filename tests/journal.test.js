import { describe, it, expect } from 'vitest'
import { paymentBehaviour, categoryOf } from '../src/utils/journal'

const today = '2026-12-07'
describe('paymentBehaviour', () => {
  it('always on time', () => {
    const r = paymentBehaviour([
      { amount: 5000, due_date: '2026-10-01', paid: true, paid_at: '2026-09-30' },
      { amount: 5000, due_date: '2026-11-01', paid: true, paid_at: '2026-11-01T10:00:00Z' },
    ], today)
    expect(r).toMatchObject({ paidCount: 2, onTime: 2, overdueCount: 0, label: 'Always on time (2 paid)', tone: 'good' })
  })
  it('late ones averaged; voids ignored', () => {
    const r = paymentBehaviour([
      { amount: 5000, due_date: '2026-10-01', paid: true, paid_at: '2026-10-11' },
      { amount: 5000, due_date: '2026-11-01', paid: true, paid_at: '2026-11-21' },
      { amount: 5000, due_date: '2026-11-15', paid: true, paid_at: '2026-11-15' },
      { amount: 0, label: 'Void — duplicate', due_date: '2026-09-01', paid: true, paid_at: '2026-12-01' },
    ], today)
    expect(r).toMatchObject({ paidCount: 3, onTime: 1, avgDaysLate: 15, label: '1 of 3 on time · late ones avg 15 days', tone: 'warn' })
  })
  it('overdue wins; empty and future-only cases', () => {
    expect(paymentBehaviour([{ amount: 1, due_date: '2026-12-01', paid: false }], today)).toMatchObject({ overdueCount: 1, label: '1 overdue now', tone: 'bad' })
    expect(paymentBehaviour([], today).label).toBe('No payments yet')
    expect(paymentBehaviour([{ amount: 1, due_date: '2026-12-20', paid: false }], today).label).toBe('Nothing due yet')
  })
})

describe('categoryOf', () => {
  it('falls back to Note', () => {
    expect(categoryOf('lesson').icon).toBe('💡')
    expect(categoryOf('zzz').key).toBe('note')
  })
})
