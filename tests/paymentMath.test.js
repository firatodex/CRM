import { describe, it, expect } from 'vitest'
import {
  monthsForCadence, cadenceLabel, syncMonthlyAndTotal, applyDiscount,
  roundMoney, roundPercent, clampMoney, clampPercent, addMonths,
  computeNextReminder, computeNextReminderAfterFirstMonth, recomputeNextReminderFromSchedule,
  periodEnd, legacySubscriptionType, legacyPaymentType,
} from '../src/utils/paymentMath'

describe('cadence', () => {
  it('maps cadence keys to months', () => {
    expect(monthsForCadence('1m')).toBe(1)
    expect(monthsForCadence('3m')).toBe(3)
    expect(monthsForCadence('6m')).toBe(6)
    expect(monthsForCadence('12m')).toBe(12)
    expect(monthsForCadence('custom', 4)).toBe(4)
    expect(monthsForCadence('custom', 2.7)).toBe(2)
    expect(monthsForCadence('custom', 0)).toBe(1)
    expect(monthsForCadence('unknown')).toBe(1)
  })
  it('labels cadences', () => {
    expect(cadenceLabel('3m')).toBe('Quarterly (3m)')
    expect(cadenceLabel('custom', 5)).toBe('Every 5 month(s)')
    expect(cadenceLabel(null)).toBe('—')
  })
})

describe('rounding and clamping', () => {
  it('rounds money to whole rupees and percent to 2 dp', () => {
    expect(roundMoney(1234.5)).toBe(1235)
    expect(roundMoney('abc')).toBe(0)
    expect(roundPercent(12.3456)).toBe(12.35)
  })
  it('never lets money go negative or percent above 100', () => {
    expect(clampMoney(-5)).toBe(0)
    expect(clampMoney(NaN)).toBe(0)
    expect(clampPercent(150)).toBe(100)
    expect(clampPercent(-1)).toBe(0)
  })
})

describe('syncMonthlyAndTotal', () => {
  it('monthly edit → total = monthly × months', () => {
    expect(syncMonthlyAndTotal({ monthly: 5000, months: 3, edited: 'monthly' })).toEqual({ monthly: 5000, total: 15000 })
  })
  it('total edit → monthly = total ÷ months (rounded)', () => {
    expect(syncMonthlyAndTotal({ total: 10000, months: 3, edited: 'total' })).toEqual({ monthly: 3333, total: 10000 })
  })
  it('treats 0 months as 1', () => {
    expect(syncMonthlyAndTotal({ total: 9000, months: 0, edited: 'total' })).toEqual({ monthly: 9000, total: 9000 })
  })
})

describe('applyDiscount', () => {
  it('percent edit', () => {
    expect(applyDiscount({ base: 50000, percent: 10, edited: 'percent' })).toEqual({ percent: 10, amount: 5000, net: 45000 })
  })
  it('amount edit', () => {
    expect(applyDiscount({ base: 30000, amount: 1000, edited: 'amount' })).toEqual({ percent: 3.33, amount: 1000, net: 29000 })
  })
  it('discount can never exceed the base', () => {
    expect(applyDiscount({ base: 1000, amount: 5000, edited: 'amount' })).toEqual({ percent: 100, amount: 1000, net: 0 })
  })
  it('zero base → nothing', () => {
    expect(applyDiscount({ base: 0, percent: 10, edited: 'percent' })).toEqual({ percent: 0, amount: 0, net: 0 })
  })
})

describe('dates', () => {
  it('addMonths adds calendar months', () => {
    expect(addMonths('2026-01-15', 1)).toBe('2026-02-15')
    expect(addMonths('2026-11-30', 3)).toBe('2027-03-02') // JS overflow: Feb 30 → Mar 2
    expect(addMonths('2026-12-04', 12)).toBe('2027-12-04')
  })
  it('periodEnd is the day before the next period', () => {
    expect(periodEnd('2026-01-01', '1m')).toBe('2026-01-31')
    expect(periodEnd('2026-01-01', '12m')).toBe('2026-12-31')
    expect(periodEnd(null, '1m')).toBe(null)
  })
})

describe('next reminder', () => {
  const today = '2026-12-04'
  it('future start → reminder on the start date', () => {
    expect(computeNextReminder('2026-12-10', '1m', null, today)).toBe('2026-12-10')
  })
  it('past start → start + one interval', () => {
    expect(computeNextReminder('2026-11-01', '3m', null, today)).toBe('2027-02-01')
  })
  it('recompute walks forward to the first boundary on/after today', () => {
    expect(recomputeNextReminderFromSchedule('2026-06-10', '1m', null, today)).toBe('2026-12-10')
    expect(recomputeNextReminderFromSchedule('2026-06-04', '1m', null, today)).toBe('2026-12-04')
    expect(recomputeNextReminderFromSchedule('2027-01-01', '1m', null, today)).toBe('2027-01-01')
  })
  it('after a first-month charge, the regular cycle starts one period later', () => {
    expect(computeNextReminderAfterFirstMonth('2026-12-04', '1m', null, today)).toBe('2027-01-04')
  })
  it('works without an explicit today (uses the real date)', () => {
    expect(computeNextReminder('2999-01-01', '1m')).toBe('2999-01-01')
    expect(recomputeNextReminderFromSchedule('2999-01-01', '1m')).toBe('2999-01-01')
  })
  it('no start date → no reminder', () => {
    expect(computeNextReminder(null, '1m')).toBe(null)
    expect(recomputeNextReminderFromSchedule('', '1m')).toBe(null)
  })
})

describe('legacy columns', () => {
  it('maps pricing model to the old columns', () => {
    expect(legacySubscriptionType('one_time', '1m')).toBe('one_time')
    expect(legacySubscriptionType('recurring', '12m')).toBe('annual')
    expect(legacySubscriptionType('recurring', '3m')).toBe('monthly')
    expect(legacyPaymentType('recurring')).toBe('monthly')
    expect(legacyPaymentType('one_time')).toBe('lump_sum')
  })
})
