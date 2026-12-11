import { describe, expect, it } from 'vitest'
import { billToFromProfile, upiPayUrl } from '../src/utils/paymentRequestSettings'

describe('billToFromProfile', () => {
  const client = { name: 'Dhaval Patel', company: 'Dhaval Electric Solution' }
  it('prints GSTIN and address only when verified', () => {
    const p = { gst_verified: true, gstin: '24CJYPP3644N1ZA', billing_address: 'Ranip', trade_name: 'DHAVAL ELECTRIC SOLUTION' }
    expect(billToFromProfile(client, p)).toEqual({ name: 'DHAVAL ELECTRIC SOLUTION', contact: 'Dhaval Patel', gstin: '24CJYPP3644N1ZA', address: 'Ranip' })
  })
  it('hides unverified GST details', () => {
    const p = { gst_verified: false, gstin: '24AAAAA0000A1Z5', billing_address: 'Somewhere' }
    const b = billToFromProfile(client, p)
    expect(b.gstin).toBe('')
    expect(b.address).toBe('')
    expect(b.name).toBe('Dhaval Electric Solution')
  })
  it('works with no profile', () => {
    expect(billToFromProfile(client, null).gstin).toBe('')
  })
})

describe('upiPayUrl', () => {
  it('fills in the amount', () => {
    const u = upiPayUrl({ upiId: 'x@ybl', payeeName: 'Afzal Dosani', amount: 5900, note: 'Dyzen' })
    expect(u).toContain('pa=x%40ybl')
    expect(u).toContain('am=5900.00')
    expect(u.startsWith('upi://pay?')).toBe(true)
  })
  it('is empty without a UPI ID', () => {
    expect(upiPayUrl({ upiId: '', amount: 10 })).toBe('')
  })
})
