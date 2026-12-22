// @vitest-environment jsdom
// CRM amounts already include GST. A ₹5,900 bill must stay ₹5,900 on every document.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { gstRateFor, splitGst } from '../src/utils/paymentMath'
import { commercialsFromDeal } from '../src/utils/agreement'
import { paymentRequestTotals, requestDraftFromQueueItem } from '../src/utils/paymentRequestSettings'

vi.mock('../src/supabase', () => {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null }) }
  return { supabase: { from: () => q } }
})
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { default: PaymentRequestModal } = await import('../src/components/PaymentRequestModal')

describe('splitGst', () => {
  it('splits to round figures', () => {
    expect(splitGst(5900, 18)).toEqual({ base: 5000, gst: 900, total: 5900 })
    expect(splitGst(5900, 0)).toEqual({ base: 5900, gst: 0, total: 5900 })
  })
  it('base + GST equals the total for real unpaid amounts', () => {
    for (const t of [5898.82, 6999, 16000, 22600, 20400, 34810, 900, 14500]) {
      const s = splitGst(t, 18)
      expect(Math.round((s.base + s.gst) * 100)).toBe(Math.round(t * 100))
    }
    expect(splitGst(16000, 18).gst).toBe(2440.68) // same as payments.gst_amount in the database
  })
})

it('gstRateFor: the bill first, then the deal, 18 by default', () => {
  expect(gstRateFor({ gst_rate: 0 }, { gst_rate: 18 })).toBe(0)
  expect(gstRateFor(null, { gst_applicable: false, gst_rate: 18 })).toBe(0)
  expect(gstRateFor(null, { gst_rate: 0 })).toBe(0)
  expect(gstRateFor(null, null)).toBe(18)
})

it('request totals keep the CRM amount', () => {
  const item = { amount: 5900, deal: { gst_applicable: true, gst_rate: 18 }, client: { id: 'c' } }
  const d = requestDraftFromQueueItem(item)
  expect(paymentRequestTotals({ gross: d.amount, gstRate: d.gstRate, gstEnabled: true }))
    .toEqual({ base: 5000, gstRate: 18, gst: 900, total: 5900 })
})

it('agreement keeps the agreed amount', () => {
  const rows = commercialsFromDeal({ pricing_model: 'recurring', billing_cadence: '1m', net_price: 5900, gst_rate: 18 })
  expect(rows[0].value).toBe('₹5,000 + GST 18% (₹900) = ₹5,900')
})

describe('payment request window', () => {
  let root, div
  afterEach(() => { act(() => root.unmount()); div.remove() })
  const open = async props => {
    div = document.createElement('div'); document.body.appendChild(div); root = createRoot(div)
    await act(async () => { root.render(<PaymentRequestModal client={{ id: 'c', name: 'Test' }} onClose={() => {}} {...props} />) })
  }
  const field = n => document.querySelector(`[data-field="${n}"]`)?.textContent
  const type = async (el, v) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })

  it('₹5,900 bill: PDF asks for ₹5,900, not ₹6,962', async () => {
    await open({ amount: 5900, gstRate: 18 })
    expect([field('base'), field('gst'), field('payable'), field('bank-transfer')])
      .toEqual(['₹5,000.00', '₹900.00', '₹5,900.00', '₹5,900.00'])
  })
  it('no-GST client: no GST line, same amount', async () => {
    await open({ amount: 24999, gstRate: 0 })
    expect(field('payable')).toBe('₹24,999.00')
    expect(field('gst')).toBeUndefined()
  })
  const choose = async label => act(async () => {
    [...document.querySelectorAll('.payreq-gst-choice button')].find(b => b.textContent.startsWith(label)).click()
  })
  it('a typed amount can include GST, exclude it, or have none', async () => {
    await open({ amount: 0 })
    await type(document.getElementById('payreq-base'), '11800')
    expect([field('base'), field('gst'), field('payable')]).toEqual(['₹11,800.00', '₹2,124.00', '₹13,924.00'])
    await choose('GST already included')
    expect([field('base'), field('gst'), field('payable')]).toEqual(['₹10,000.00', '₹1,800.00', '₹11,800.00'])
    await choose('No GST')
    expect([field('base'), field('gst'), field('payable')]).toEqual(['₹11,800.00', undefined, '₹11,800.00'])
  })
  it('Ramsun: ₹13,340 with GST inside stays ₹13,340 everywhere', async () => {
    await open({ amount: 0 })
    await type(document.getElementById('payreq-base'), '13340')
    await choose('GST already included')
    expect(field('hero')).toBe('₹13,340.00 (GST included)')
    expect([field('base'), field('gst'), field('payable'), field('bank-transfer')])
      .toEqual(['₹11,305.08', '₹2,034.92', '₹13,340.00', '₹13,340.00'])
  })
  it('typing over a CRM bill means before GST; a choice already made is kept', async () => {
    await open({ amount: 5900, gstRate: 18 })
    await type(document.getElementById('payreq-base'), '5000')
    expect([field('base'), field('gst'), field('payable')]).toEqual(['₹5,000.00', '₹900.00', '₹5,900.00'])
    await choose('GST already included')
    await type(document.getElementById('payreq-base'), '4000')
    expect(field('payable')).toBe('₹4,000.00')
  })
  it('a no-GST client stays no-GST when an amount is typed', async () => {
    await open({ amount: 24999, gstRate: 0 })
    await type(document.getElementById('payreq-base'), '20000')
    expect(field('payable')).toBe('₹20,000.00')
  })
  it('warns when the request differs from the CRM amount', async () => {
    await open({ amount: 5900, gstRate: 18 })
    expect(document.querySelector('.payreq-crm-diff')).toBeNull()
    await choose('Add GST on top')
    expect(field('payable')).toBe('₹6,962.00')
    expect(document.querySelector('.payreq-crm-diff').textContent).toContain('₹1,062.00 more than the ₹5,900.00')
  })
})
