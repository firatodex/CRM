import { describe, it, expect } from 'vitest'
import { buildDealRow, firstMonthRow, firstPaymentRow, defaultOnboardingSteps, wonClientPatch } from '../src/utils/paymentPlan'

const today = '2026-12-04'
const client = { id: 'c1' }
const recurring = {
  product_sold: 'CRM app', pricing_model: 'recurring', list_price: 6000, discount_percent: 0, discount_amount: 0,
  net_price: 6000, monthly_price: 6000, net_monthly_price: 6000, billing_cadence: '1m', custom_interval_months: null,
  billing_start_date: '2026-12-10', first_month_amount: null, reminder_enabled: true, mark_paid_today: false,
}
const oneTime = {
  product_sold: 'Website', pricing_model: 'one_time', list_price: 40000, discount_percent: 10, discount_amount: 4000,
  net_price: 36000, monthly_price: null, net_monthly_price: null, billing_cadence: null, custom_interval_months: null,
  billing_start_date: today, reminder_enabled: false, mark_paid_today: true,
}

describe('buildDealRow', () => {
  it('new recurring plan: reminder on a future start date; legacy columns filled', () => {
    const { dealRow, start, firstMonth } = buildDealRow({ data: recurring, client, today })
    expect(start).toBe('2026-12-10')
    expect(firstMonth).toBe(0)
    expect(dealRow).not.toHaveProperty('stage') // deals has no stage column
    expect(dealRow).toMatchObject({
      client_id: 'c1', deal_value: 6000, next_reminder_at: '2026-12-10',
      payment_type: 'monthly', subscription_type: 'monthly', currency: 'INR', delivery_status: false,
    })
  })
  it('first-month extra pushes the regular cycle one period later', () => {
    const { dealRow, firstMonth } = buildDealRow({ data: { ...recurring, billing_start_date: today, first_month_amount: 2500 }, client, today })
    expect(firstMonth).toBe(2500)
    expect(dealRow.next_reminder_at).toBe('2027-01-04')
    expect(dealRow.first_month_amount).toBe(2500)
  })
  it('editing without changing the schedule keeps the existing reminder (overdue stays overdue)', () => {
    const existing = { billing_cadence: '1m', custom_interval_months: null, billing_start_date: '2026-12-10', next_reminder_at: '2026-11-01', delivery_status: true }
    const { dealRow } = buildDealRow({ data: recurring, client, existingDeal: existing, today })
    expect(dealRow.next_reminder_at).toBe('2026-11-01')
    expect(dealRow.delivery_status).toBe(true)
  })
  it('editing the cadence recomputes the reminder from the schedule', () => {
    const existing = { billing_cadence: '1m', billing_start_date: '2026-06-01', next_reminder_at: '2026-11-01' }
    const { dealRow } = buildDealRow({ data: { ...recurring, billing_cadence: '3m', billing_start_date: '2026-06-01' }, client, existingDeal: existing, today })
    expect(dealRow.next_reminder_at).toBe('2027-03-01') // Jun → Sep → Dec 1 (past) → Mar 1
  })
  it('one-time plan: no reminder, lump sum', () => {
    const { dealRow } = buildDealRow({ data: oneTime, client, today })
    expect(dealRow).toMatchObject({ next_reminder_at: null, payment_type: 'lump_sum', subscription_type: 'one_time', deal_value: 36000 })
  })
})

describe('payment rows', () => {
  it('first-month row covers one month', () => {
    expect(firstMonthRow('d1', '2026-12-04', 2500)).toEqual({
      deal_id: 'd1', label: 'First month', amount: 2500, due_date: '2026-12-04', kind: 'first_month',
      period_start: '2026-12-04', period_end: '2027-01-03',
    })
  })
  it('one-time close payment, paid today', () => {
    expect(firstPaymentRow({ dealId: 'd1', data: oneTime, start: today, today })).toMatchObject({
      label: 'Deal close payment', amount: 36000, paid: true, paid_at: today, kind: 'one_time', period_end: today,
    })
  })
  it('first recurring period, unpaid', () => {
    expect(firstPaymentRow({ dealId: 'd1', data: recurring, start: '2026-12-10', today })).toMatchObject({
      label: 'Monthly fee', amount: 6000, paid: false, paid_at: null, kind: 'recurring_period', period_end: '2027-01-09',
    })
  })
  it('onboarding: 5 steps a week apart', () => {
    const steps = defaultOnboardingSteps('c1', '2026-12-28')
    expect(steps.map(s => s.due_date)).toEqual(['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'])
    expect(steps[0]).toMatchObject({ client_id: 'c1', step_order: 0, step_label: 'Onboarding call' })
  })
})

describe('wonClientPatch', () => {
  it('sets potential_revenue to the finalized amount and adds the app-user tag', () => {
    expect(wonClientPatch({ potential_revenue: 50000, tags: ['PB pending installs'] }, [{ net_price: '41299' }]))
      .toEqual({ potential_revenue: 41299, tags: ['PB pending installs', 'app-user'] })
  })
  it('sums every deal of the client (second project adds to the first)', () => {
    expect(wonClientPatch({ potential_revenue: 15000, tags: ['app-user'] }, [{ net_price: 15000 }, { net_price: '5310' }]))
      .toEqual({ potential_revenue: 20310 })
  })
  it('handles missing tags and returns null when nothing changes', () => {
    expect(wonClientPatch({ potential_revenue: null, tags: null }, [{ net_price: 1000 }]))
      .toEqual({ potential_revenue: 1000, tags: ['app-user'] })
    expect(wonClientPatch({ potential_revenue: '4130', tags: ['app-user'] }, [{ net_price: '4130' }])).toBeNull()
  })
})
