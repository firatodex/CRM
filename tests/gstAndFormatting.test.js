import { describe, it, expect } from 'vitest'
import { paymentRequestTotals, formatInrExact } from '../src/utils/paymentRequestSettings'
import { formatCurrency, phoneDigits, samePhone } from '../src/utils'

describe('GST totals on payment requests', () => {
  it('adds 18% GST when enabled', () => {
    expect(paymentRequestTotals({ base: 10000, gstRate: 18, gstEnabled: true }))
      .toEqual({ base: 10000, gstRate: 18, gst: 1800, total: 11800 })
  })
  it('no GST when disabled', () => {
    expect(paymentRequestTotals({ base: 10000, gstRate: 18, gstEnabled: false }).total).toBe(10000)
  })
  it('negative / junk input becomes 0', () => {
    expect(paymentRequestTotals({ base: -5, gstRate: 'x', gstEnabled: true }))
      .toEqual({ base: 0, gstRate: 0, gst: 0, total: 0 })
  })
  it('formats exact rupees Indian-style', () => {
    expect(formatInrExact(123456.5)).toBe('1,23,456.50')
    expect(formatInrExact('bad')).toBe('0.00')
  })
})

describe('formatCurrency (compact ₹)', () => {
  it('uses L and K', () => {
    expect(formatCurrency(200000)).toBe('₹2L')
    expect(formatCurrency(250000)).toBe('₹2.5L')
    expect(formatCurrency(15000)).toBe('₹15K')
    expect(formatCurrency(1500)).toBe('₹1.5K')
    expect(formatCurrency(999)).toBe('₹999')
    expect(formatCurrency(-50000)).toBe('-₹50K')
  })
  it('handles empty values', () => {
    expect(formatCurrency(null)).toBe('—')
    expect(formatCurrency('')).toBe('—')
    expect(formatCurrency(0)).toBe('₹0')
  })
})

describe('phone matching (last 10 digits)', () => {
  it('strips +91 / 91 / 0 and formatting', () => {
    expect(phoneDigits('+91 98765 43210')).toBe('9876543210')
    expect(phoneDigits('919876543210')).toBe('9876543210')
    expect(phoneDigits('09876543210')).toBe('9876543210')
  })
  it('matches the same number written differently', () => {
    expect(samePhone('+91-98765-43210', '9876543210')).toBe(true)
    expect(samePhone('9876543210', '9876543211')).toBe(false)
    expect(samePhone('', '')).toBe(false)
  })
})
