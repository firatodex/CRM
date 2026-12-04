import { describe, it, expect, vi } from 'vitest'

vi.mock('../src/supabase', () => ({ supabase: {} }))
const { isDealSettled, pickOpenOrNewestDeal, paymentStatusForClient, duePaymentReminders } =
  await import('../src/utils/paymentReminders')

const today = '2026-12-04'

describe('isDealSettled', () => {
  it('one-time deal with an unpaid row is not settled', () => {
    const deal = { id: 'd', pricing_model: 'one_time', deal_value: 1000 }
    expect(isDealSettled(deal, [{ deal_id: 'd', paid: false, amount: 1000 }], today)).toBe(false)
    expect(isDealSettled(deal, [{ deal_id: 'd', paid: true, amount: 1000 }], today)).toBe(true)
  })
  it('one-time deal with value but no payment rows is not settled', () => {
    expect(isDealSettled({ id: 'd', pricing_model: 'one_time', deal_value: 1000 }, [], today)).toBe(false)
  })
  it('recurring deal with an overdue reminder is not settled', () => {
    expect(isDealSettled({ id: 'd', pricing_model: 'recurring', next_reminder_at: '2026-12-01' }, [], today)).toBe(false)
    expect(isDealSettled({ id: 'd', pricing_model: 'recurring', next_reminder_at: '2026-12-10' }, [], today)).toBe(true)
  })
})

describe('paymentStatusForClient', () => {
  it('no deals → No plan', () => {
    expect(paymentStatusForClient('c', [], [], today).key).toBe('no_plan')
  })
  it('overdue unpaid bill → Overdue with balance', () => {
    const deals = [{ id: 'd', client_id: 'c', pricing_model: 'one_time', deal_value: 5000 }]
    const pays = [{ deal_id: 'd', paid: false, amount: 5000, due_date: '2026-11-30' }]
    expect(paymentStatusForClient('c', deals, pays, today)).toMatchObject({ key: 'overdue', unpaidBal: 5000 })
  })
  it('unpaid but not yet due → Unpaid', () => {
    const deals = [{ id: 'd', client_id: 'c', pricing_model: 'one_time', deal_value: 5000 }]
    const pays = [{ deal_id: 'd', paid: false, amount: 5000, due_date: '2026-12-20' }]
    expect(paymentStatusForClient('c', deals, pays, today).key).toBe('unpaid')
  })
  it('all recurring and up to date → Current', () => {
    const deals = [{ id: 'd', client_id: 'c', pricing_model: 'recurring', next_reminder_at: '2026-12-20' }]
    expect(paymentStatusForClient('c', deals, [], today)).toMatchObject({ key: 'paid', label: 'Current' })
  })
})

describe('pickOpenOrNewestDeal', () => {
  it('prefers the newest unsettled deal', () => {
    const deals = [
      { id: 'old', client_id: 'c', pricing_model: 'one_time', deal_value: 1, created_at: '2026-01-01' },
      { id: 'new', client_id: 'c', pricing_model: 'one_time', deal_value: 1, created_at: '2026-06-01' },
    ]
    const pays = [{ deal_id: 'new', paid: true, amount: 1 }, { deal_id: 'old', paid: false, amount: 1 }]
    expect(pickOpenOrNewestDeal('c', deals, pays, today).id).toBe('old')
  })
})

describe('duePaymentReminders', () => {
  it('lists recurring deals due today or overdue, oldest first, skipping disabled ones', () => {
    const clients = [{ id: 'c' }]
    const deals = [
      { id: 'a', client_id: 'c', pricing_model: 'recurring', next_reminder_at: today },
      { id: 'b', client_id: 'c', pricing_model: 'recurring', next_reminder_at: '2026-11-01' },
      { id: 'x', client_id: 'c', pricing_model: 'recurring', next_reminder_at: '2026-11-01', reminder_enabled: false },
      { id: 'y', client_id: 'c', pricing_model: 'recurring', next_reminder_at: '2026-12-05' },
      { id: 'z', client_id: 'c', pricing_model: 'one_time', next_reminder_at: '2026-11-01' },
    ]
    const r = duePaymentReminders(deals, clients, today)
    expect(r.map(x => [x.deal.id, x.overdue])).toEqual([['b', true], ['a', false]])
  })
})
