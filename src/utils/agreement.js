// Agreement content: what the client reads and signs. Built from the client, its deal
// (payment plan) and the Settings tab; frozen into agreements.content once sent.
// Pinned by tests/agreement.test.js.
import { cadenceLabel, gstRateFor, splitGst } from './paymentMath'
import { waLink } from '../utils'

export const AGREEMENT_TITLE = 'Scope of Work & Service Agreement'

/** Exact rupees for documents (formatCurrency abbreviates to K/L). */
const paise = n => Math.round((Number(n) || 0) * 100) / 100

export function rupees(n) {
  const v = paise(n)
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

// Deal amounts already include GST: show the split, keep the agreed total.
function withGst(amount, deal) {
  const rate = gstRateFor(null, deal)
  if (!rate) return `${rupees(amount)} (no GST)`
  const { base, gst, total } = splitGst(amount, rate)
  return `${rupees(base)} + GST ${rate}% (${rupees(gst)}) = ${rupees(total)}`
}

/** Commercials as label/value lines, from the deal (payment plan). */
export function commercialsFromDeal(deal) {
  if (!deal) return []
  const lines = []
  if (deal.product_sold) lines.push({ label: 'Product', value: deal.product_sold })
  const recurring = deal.pricing_model === 'recurring'
  const list = Number(deal.list_price) || 0
  const net = Number(deal.net_price) || 0
  const discPct = Number(deal.discount_percent) || 0
  const discAmt = Number(deal.discount_amount) || 0
  const incl = gstRateFor(null, deal) ? ' incl. GST' : ''
  if (!recurring) {
    if (discAmt > 0 && list > net) {
      lines.push({ label: 'List price', value: rupees(list) + incl })
      lines.push({ label: 'Discount', value: `${discPct ? discPct + '% ' : ''}(${rupees(discAmt)}${incl})` })
    }
    lines.push({ label: 'Amount', value: withGst(net, deal) })
  } else {
    const cadence = cadenceLabel(deal.billing_cadence, deal.custom_interval_months)
    if (discAmt > 0 && list > net) lines.push({ label: 'Discount', value: `${discPct ? discPct + '% ' : ''}(${rupees(discAmt)}${incl} per billing period)` })
    lines.push({ label: `Subscription fee (${cadence})`, value: withGst(net, deal) })
    if (Number(deal.first_month_amount) > 0) lines.push({ label: 'First month (one time)', value: withGst(deal.first_month_amount, deal) })
  }
  const start = deal.billing_start_date || deal.subscription_start
  if (start) lines.push({ label: recurring ? 'Billing starts' : 'Payment due', value: start })
  return lines
}

/** The template for a product name (case-insensitive, then partial match), or null. */
export function templateFor(templates, product) {
  const list = Array.isArray(templates) ? templates : []
  const p = String(product || '').toLowerCase().trim()
  if (!p) return null
  return list.find(t => t.product?.toLowerCase() === p)
    || list.find(t => p.includes(t.product?.toLowerCase()) || t.product?.toLowerCase().includes(p))
    || null
}

/** A new draft's content. `form` holds what the user edited in the builder. */
export function buildAgreementContent({ client, deal, settings, form = {}, today }) {
  const s = settings || {}
  const defaults = s.agreement_defaults || {}
  const product = form.product ?? deal?.product_sold ?? ''
  const tpl = templateFor(s.product_templates, product)
  const lines = v => (Array.isArray(v) ? v : String(v || '').split('\n')).map(x => String(x).trim()).filter(Boolean)
  return {
    title: AGREEMENT_TITLE,
    prepared_on: today,
    company: { ...(s.company || {}) },
    client: {
      name: form.client_name ?? client?.name ?? '',
      company: form.client_company ?? client?.company ?? '',
      phone: form.client_phone ?? client?.phone ?? '',
      email: form.client_email ?? client?.email ?? '',
      gstin: form.client_gstin ?? client?.gstin ?? '',
      address: form.client_address ?? '',
    },
    product,
    provides: lines(form.provides ?? tpl?.provides ?? []),
    client_duties: lines(form.client_duties ?? tpl?.client_duties ?? []),
    go_live_date: form.go_live_date || null,
    changes_days: Number(form.changes_days ?? defaults.changes_days ?? 30),
    support_days: Number(form.support_days ?? defaults.support_days ?? 90),
    commercials: form.commercials ?? commercialsFromDeal(deal),
    notes: String(form.notes || '').trim(),
    terms: { version: s.agreement_terms?.version ?? 1, text: s.agreement_terms?.text ?? '' },
  }
}

/** What's missing before an agreement can be sent. */
export function agreementProblems(content) {
  const p = []
  if (!content?.client?.company && !content?.client?.name) p.push('Client name or company')
  if (!content?.client?.phone && !content?.client?.email) p.push('Client phone or email')
  if (!content?.provides?.length) p.push('What Dyzen provides')
  if (!content?.commercials?.length) p.push('Commercials')
  if (!content?.terms?.text?.trim()) p.push('Terms (Settings → Terms)')
  return p
}

/** Status label for the CRM: Draft / Sent / Opened / Signed / Expired / Cancelled. */
export function agreementStage(a, now = new Date()) {
  if (!a) return null
  if (a.status === 'signed') return 'Signed'
  if (a.status === 'cancelled') return 'Cancelled'
  if (a.status === 'draft') return 'Draft'
  if (a.expires_at && new Date(a.expires_at) < now) return 'Expired'
  return a.viewed_at ? 'Opened' : 'Sent'
}

/** wa.me link with the signing message typed in. */
export function agreementWhatsApp(phone, { link, clientName, companyName, days }) {
  const base = waLink(phone)
  if (!base) return null
  const msg = `Namaste ${clientName || ''},\n\nPlease read the scope of work and terms from ${companyName || 'Dyzen'} and sign online (works on your phone, takes 2 minutes):\n${link}\n\nThe link is valid for ${days || 14} days. Thank you!`
  return base.endsWith('text=') ? base + encodeURIComponent(msg) : `${base}${base.includes('?') ? '&' : '?'}text=${encodeURIComponent(msg)}`
}

/** Next terms version: bump only when the text changed. */
export function nextTerms(current, newText) {
  const text = String(newText || '').trim()
  const cur = current || { version: 0, text: '' }
  if (text === String(cur.text || '').trim()) return cur
  return { version: (Number(cur.version) || 0) + 1, text }
}

/** Commercials ⇄ editable text, one "Label: value" per line. */
export function commercialsToText(rows) {
  return (rows || []).map(r => `${r.label}: ${r.value}`).join('\n')
}
export function textToCommercials(text) {
  return String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':')
    return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : { label: 'Item', value: l }
  })
}

/** The editor's form for an agreement's content. */
export function contentToForm(c) {
  const cl = c?.client || {}
  return {
    client_name: cl.name || '', client_company: cl.company || '', client_phone: cl.phone || '',
    client_email: cl.email || '', client_gstin: cl.gstin || '', client_address: cl.address || '',
    product: c?.product || '',
    provides: (c?.provides || []).join('\n'),
    client_duties: (c?.client_duties || []).join('\n'),
    go_live_date: c?.go_live_date || '',
    changes_days: c?.changes_days ?? 30, support_days: c?.support_days ?? 90,
    commercials: commercialsToText(c?.commercials),
    notes: c?.notes || '',
  }
}

/** Form → content (drafts take company details and terms from the current Settings). */
export function formToContent({ form, client, deal, settings, today }) {
  return buildAgreementContent({ client, deal, settings, today, form: { ...form, commercials: textToCommercials(form.commercials) } })
}
