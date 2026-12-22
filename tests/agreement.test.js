import { describe, it, expect } from 'vitest'
import {
  rupees, commercialsFromDeal, templateFor, buildAgreementContent, agreementProblems,
  agreementStage, agreementWhatsApp, nextTerms,
} from '../src/utils/agreement'

const settings = {
  company: { name: 'DYZEN Solar Technologies', gstin: '24CNIPD2882E1Z7' },
  agreement_defaults: { changes_days: 30, support_days: 90, link_valid_days: 14 },
  agreement_terms: { version: 2, text: '1. Scope ...' },
  product_templates: [
    { product: 'CRM Software', provides: ['Setup', 'Training'], client_duties: ['Point person'] },
    { product: 'Inventory', provides: ['Item master'], client_duties: ['Stock count'] },
  ],
}
const oneTime = { product_sold: 'CRM Software', pricing_model: 'one_time', list_price: 40000, discount_percent: 10, discount_amount: 4000, net_price: 36000, gst_applicable: true, gst_rate: 18, billing_start_date: '2026-12-10' }
const monthly = { product_sold: 'CRM Software', pricing_model: 'recurring', billing_cadence: '1m', list_price: 5000, net_price: 5000, discount_amount: 0, first_month_amount: 2500, billing_start_date: '2026-12-10' }

describe('rupees', () => {
  it('exact Indian grouping, no K/L abbreviations', () => {
    expect(rupees(118000)).toBe('₹1,18,000')
    expect(rupees(4130.5)).toBe('₹4,130.5')
  })
})

describe('commercialsFromDeal', () => {
  it('one-time: list price, discount, amount with GST', () => {
    expect(commercialsFromDeal(oneTime)).toEqual([
      { label: 'Product', value: 'CRM Software' },
      { label: 'List price', value: '₹40,000 incl. GST' },
      { label: 'Discount', value: '10% (₹4,000 incl. GST)' },
      { label: 'Amount', value: '₹30,508.47 + GST 18% (₹5,491.53) = ₹36,000' },
      { label: 'Payment due', value: '2026-12-10' },
    ])
  })
  it('recurring: fee per cadence, first month, start; GST defaults to 18%', () => {
    expect(commercialsFromDeal(monthly)).toEqual([
      { label: 'Product', value: 'CRM Software' },
      { label: 'Subscription fee (Monthly)', value: '₹4,237.29 + GST 18% (₹762.71) = ₹5,000' },
      { label: 'First month (one time)', value: '₹2,118.64 + GST 18% (₹381.36) = ₹2,500' },
      { label: 'Billing starts', value: '2026-12-10' },
    ])
  })
  it('no GST when the deal says so; no deal → no lines', () => {
    expect(commercialsFromDeal({ ...oneTime, discount_amount: 0, gst_applicable: false })[1]).toEqual({ label: 'Amount', value: '₹36,000 (no GST)' })
    expect(commercialsFromDeal(null)).toEqual([])
  })
})

describe('templateFor', () => {
  it('exact, then partial match, case-insensitive', () => {
    expect(templateFor(settings.product_templates, 'crm software').product).toBe('CRM Software')
    expect(templateFor(settings.product_templates, 'CRM Software — trial month').product).toBe('CRM Software')
    expect(templateFor(settings.product_templates, 'Website')).toBeNull()
    expect(templateFor(settings.product_templates, '')).toBeNull()
  })
})

describe('buildAgreementContent', () => {
  const client = { name: 'Sagarbhai', company: 'Sagar Solar', phone: '9876543210', email: 'a@b.in', gstin: '' }
  it('prefills from client, deal, template and settings', () => {
    const c = buildAgreementContent({ client, deal: oneTime, settings, today: '2026-12-07' })
    expect(c.client).toMatchObject({ name: 'Sagarbhai', company: 'Sagar Solar', phone: '9876543210', email: 'a@b.in' })
    expect(c.provides).toEqual(['Setup', 'Training'])
    expect(c.client_duties).toEqual(['Point person'])
    expect(c.terms).toEqual({ version: 2, text: '1. Scope ...' })
    expect(c.changes_days).toBe(30)
    expect(c.commercials[0]).toEqual({ label: 'Product', value: 'CRM Software' })
    expect(agreementProblems(c)).toEqual([])
  })
  it('edited text wins; blank lines dropped', () => {
    const c = buildAgreementContent({ client, deal: oneTime, settings, today: '2026-12-07',
      form: { provides: 'A\n\n B \n', client_email: 'x@y.in', go_live_date: '2027-01-05', notes: '  hi ' } })
    expect(c.provides).toEqual(['A', 'B'])
    expect(c.client.email).toBe('x@y.in')
    expect(c.go_live_date).toBe('2027-01-05')
    expect(c.notes).toBe('hi')
  })
  it('lists what is missing', () => {
    const c = buildAgreementContent({ client: {}, deal: null, settings: {}, today: '2026-12-07' })
    expect(agreementProblems(c)).toEqual(['Client name or company', 'Client phone or email', 'What Dyzen provides', 'Commercials', 'Terms (Settings → Terms)'])
  })
})

describe('agreementStage', () => {
  const now = new Date('2026-12-07T12:00:00Z')
  it('maps status + dates', () => {
    expect(agreementStage({ status: 'draft' }, now)).toBe('Draft')
    expect(agreementStage({ status: 'sent', expires_at: '2026-12-20T00:00:00Z' }, now)).toBe('Sent')
    expect(agreementStage({ status: 'sent', expires_at: '2026-12-20T00:00:00Z', viewed_at: '2026-12-07T10:00:00Z' }, now)).toBe('Opened')
    expect(agreementStage({ status: 'sent', expires_at: '2026-12-01T00:00:00Z' }, now)).toBe('Expired')
    expect(agreementStage({ status: 'signed' }, now)).toBe('Signed')
    expect(agreementStage({ status: 'cancelled' }, now)).toBe('Cancelled')
  })
})

describe('agreementWhatsApp', () => {
  it('builds a WhatsApp link with the message and link', () => {
    const url = agreementWhatsApp('98765 43210', { link: 'https://crm.example/agree/abc', clientName: 'Sagarbhai', companyName: 'DYZEN', days: 14 })
    expect(url.startsWith('https://web.whatsapp.com/send?phone=919876543210&text=')).toBe(true)
    expect(decodeURIComponent(url.split('text=')[1])).toContain('https://crm.example/agree/abc')
    expect(agreementWhatsApp('', { link: 'x' })).toBeNull()
  })
})

describe('nextTerms', () => {
  it('bumps the version only when the text changes', () => {
    const cur = { version: 3, text: 'abc' }
    expect(nextTerms(cur, ' abc ')).toBe(cur)
    expect(nextTerms(cur, 'abcd')).toEqual({ version: 4, text: 'abcd' })
    expect(nextTerms(null, 'x')).toEqual({ version: 1, text: 'x' })
  })
})

import { commercialsToText, textToCommercials, contentToForm, formToContent } from '../src/utils/agreement'

describe('editor round trip', () => {
  it('commercials text ⇄ rows (value may contain colons)', () => {
    const rows = [{ label: 'Amount', value: '₹30,508.47 + GST 18% (₹5,491.53) = ₹36,000' }, { label: 'Note', value: 'due 10:00' }]
    expect(textToCommercials(commercialsToText(rows))).toEqual(rows)
    expect(textToCommercials('just text\n\n')).toEqual([{ label: 'Item', value: 'just text' }])
  })
  it('content → form → content keeps what was typed', () => {
    const c = buildAgreementContent({ client: { name: 'A', company: 'B', phone: '1' }, deal: oneTime, settings, today: '2026-12-07',
      form: { go_live_date: '2027-01-05', notes: 'n' } })
    const back = formToContent({ form: contentToForm(c), client: {}, deal: null, settings, today: '2026-12-07' })
    expect(back).toEqual(c)
  })
})
