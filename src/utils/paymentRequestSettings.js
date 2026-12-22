/** Pay-in details for payment-request PDFs (device-local, same pattern as crmPolicies). */

import { gstRateFor, splitGst } from './paymentMath'

const PAYIN_KEY = 'crm_payment_request_payin'

export const DEFAULT_PAYIN = {
  accountHolder: 'Afzal Dosani',
  bankName: 'ICICI Bank',
  accountNumber: '058601526858',
  ifsc: 'ICIC0003245',
  upiId: 'dosaniafzal5a@ibl',
  qrDataUrl: '',
}

export function getPaymentRequestPayin() {
  try {
    const raw = localStorage.getItem(PAYIN_KEY)
    if (!raw) return { ...DEFAULT_PAYIN }
    const parsed = JSON.parse(raw)
    const merged = { ...DEFAULT_PAYIN, ...(parsed && typeof parsed === 'object' ? parsed : {}) }
    // older saves had no UPI ID, or the wrong handle (@ybl); the PhonePe QR is dosaniafzal5a@ibl
    if (!merged.upiId || merged.upiId === 'dosaniafzal5a@ybl') merged.upiId = DEFAULT_PAYIN.upiId
    return merged
  } catch {
    return { ...DEFAULT_PAYIN }
  }
}

export function savePaymentRequestPayin(next) {
  const merged = { ...DEFAULT_PAYIN, ...next }
  try {
    localStorage.setItem(PAYIN_KEY, JSON.stringify(merged))
  } catch {
    /* quota / private mode */
  }
  return merged
}

/** Exact rupees for customer-facing PDFs (do not use compact K/L). */
export function formatInrExact(num) {
  const n = Number(num)
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * Totals for the PDF. `gross` = amount owed as stored in the CRM (GST inside): it is split and
 * the total never changes. Without `gross`, `base` is a typed pre-GST amount and GST is added.
 */
export function paymentRequestTotals({ base, gross = null, gstRate, gstEnabled }) {
  if (gross != null) {
    const split = splitGst(Math.max(0, Number(gross) || 0), gstEnabled ? gstRate : 0)
    return { base: split.base, gstRate: Math.max(0, Number(gstRate) || 0), gst: split.gst, total: split.total }
  }
  const b = Math.max(0, Number(base) || 0)
  const rate = Math.max(0, Number(gstRate) || 0)
  const gst = gstEnabled ? (b * rate) / 100 : 0
  return { base: b, gstRate: rate, gst, total: b + gst }
}

export function requestDraftFromQueueItem(item) {
  if (!item) return null
  return {
    client: item.client || null,
    amount: Number(item.amount) || 0,
    gstRate: gstRateFor(item.payment, item.deal),
    mode: item.kind === 'renewal' ? 'general' : 'advance',
    note: item.label || '',
  }
}

export function sanitizePdfName(name) {
  const s = String(name || 'Customer')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
  return s || 'Customer'
}

/** Shrink uploaded QR so it fits in localStorage. */
export function fileToQrDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Choose an image file for the QR code.'))
      return
    }
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const max = 480
      let { width, height } = img
      if (width > max || height > max) {
        const scale = max / Math.max(width, height)
        width = Math.round(width * scale)
        height = Math.round(height * scale)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)
      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image.'))
    }
    img.src = url
  })
}

/** Dyzen's own details, printed on every customer-facing document. */
export const SELLER = {
  name: 'Dyzen Solar Technologies',
  address: '607, Shreeji Signature Complex, Opp. Aashka Hospital, Sargasan, Gandhinagar – 382421, Gujarat',
  gstin: '24CNIPD2882E1Z7',
  phone: '+91 83202 27903',
  email: 'afzal@afzaldosani.in',
  website: 'dyzensolar.com',
}

/** UPI deep link with the amount filled in, for a scannable QR. */
export function upiPayUrl({ upiId, payeeName, amount, note }) {
  if (!upiId) return ''
  const params = new URLSearchParams({ pa: upiId, pn: payeeName || SELLER.name, cu: 'INR' })
  const n = Number(amount)
  if (Number.isFinite(n) && n > 0) params.set('am', n.toFixed(2))
  if (note) params.set('tn', String(note).slice(0, 60))
  return `upi://pay?${params.toString()}`
}

/** Bill-to block: GSTIN and address appear only when they are verified for this client. */
export function billToFromProfile(client, profile) {
  const name = profile?.trade_name || client?.company || client?.name || ''
  const contact = client?.name && client?.company ? client.name : ''
  if (!profile || !profile.gst_verified) return { name, contact, gstin: '', address: '' }
  return { name, contact, gstin: profile.gstin || '', address: profile.billing_address || '' }
}

export function formatDocDate(d) {
  const dt = d instanceof Date ? d : new Date(d)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
