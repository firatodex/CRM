import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { supabase } from '../supabase'
import {
  billToFromProfile,
  fileToQrDataUrl,
  formatDocDate,
  formatInrExact,
  SELLER,
  upiPayUrl,
  getPaymentRequestPayin,
  paymentRequestTotals,
  sanitizePdfName,
  savePaymentRequestPayin,
} from '../utils/paymentRequestSettings'
import './paymentRequest.css'

const COPY = {
  advance: {
    docSubtitle: 'Advance payment · Project kickoff',
    mainTitle: "Let's kick-start your project.",
    mainSub: 'Thank you for choosing Dyzen Solar Technologies. Please use the details below to make the advance payment and confirm project commencement.',
    heroLabel: 'Requested advance',
    heroNote: 'Project advance before commencement',
    baseLabel: 'Base amount',
    totalLabel: 'Amount payable',
    modeStatus: 'Advance payment',
  },
  general: {
    docSubtitle: 'Payment request',
    mainTitle: 'Your payment request from Dyzen.',
    mainSub: 'Thank you for choosing Dyzen Solar Technologies. Please use the details below to complete your payment at your convenience.',
    heroLabel: 'Requested amount',
    heroNote: 'Payment request',
    baseLabel: 'Amount',
    totalLabel: 'Amount payable',
    modeStatus: 'General request',
  },
}

/** How the typed amount relates to GST. */
const GST_MODES = [
  { key: 'included', label: 'GST already included' },
  { key: 'on_top', label: 'Add GST on top' },
  { key: 'none', label: 'No GST' },
]

/** Big figure on the PDF. "Including GST" leads with the full amount, so it never reads as GST extra. */
function heroText(totals, gstMode) {
  if (gstMode === 'included') return `${rupee(totals.total)} (GST included)`
  if (gstMode === 'on_top') return `${rupee(totals.base)} + ${totals.gstRate}% GST`
  return `${rupee(totals.base)} (GST not applicable)`
}

function rupee(n) {
  return `₹${formatInrExact(n)}`
}

function waitTwoFrames() {
  return new Promise(resolve => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve)
    })
  })
}

function PaymentRequestSheet({
  sheetRef,
  hostRef,
  client,
  mode,
  note,
  totals,
  gstEnabled,
  gstMode,
  payin,
  billTo,
  upiQr,
  issueDate,
  dueDate,
}) {
  const qrSrc = upiQr || payin.qrDataUrl
  const baseText = rupee(totals.base)
  const gstText = rupee(totals.gst)
  const totalText = rupee(totals.total)
  const heroAmount = heroText(totals, gstMode)

  return (
    <div className="payreq-capture-host" ref={hostRef} aria-hidden="true">
      <div
        className="payreq-sheet"
        ref={sheetRef}
        data-base={totals.base}
        data-gst={totals.gst}
        data-total={totals.total}
        data-gst-rate={totals.gstRate}
        data-gst-on={gstEnabled ? '1' : '0'}
      >
        <div className="payreq-top" />
        <div className="payreq-wrap">
          <div className="payreq-header">
            <div className="payreq-brand">
              <img className="payreq-logo" src="/dyzen-logo.png" alt="" />
              <div>
                <h1>{SELLER.name}</h1>
                <p className="payreq-seller">{SELLER.address}</p>
                <p className="payreq-seller">
                  GSTIN <strong>{SELLER.gstin}</strong> · {SELLER.phone} · {SELLER.email}
                </p>
              </div>
            </div>
            <div className="payreq-doc">
              <h2>PAYMENT REQUEST</h2>
              <p>{mode.docSubtitle}</p>
              <p>Date: <strong>{formatDocDate(issueDate)}</strong></p>
              {dueDate ? <p>Due by: <strong>{formatDocDate(dueDate)}</strong></p> : null}
            </div>
          </div>

          <div className="payreq-rule" />

          {billTo?.name ? (
            <div className="payreq-billto">
              <div className="payreq-eyebrow">Billed to</div>
              <div className="payreq-billto-name">{billTo.name}</div>
              {billTo.contact ? <div className="payreq-billto-line">Attn: {billTo.contact}</div> : null}
              {billTo.gstin ? <div className="payreq-billto-line">GSTIN {billTo.gstin}</div> : null}
              {billTo.address ? <div className="payreq-billto-line">{billTo.address}</div> : null}
            </div>
          ) : null}

          <div className="payreq-intro">
            <h2 className="payreq-title">{mode.mainTitle}</h2>
            <p className="payreq-sub">{mode.mainSub}</p>
          </div>

          <div className="payreq-hero">
            <div className="payreq-hero-label">{mode.heroLabel}</div>
            <div className="payreq-hero-amount" data-field="hero">{heroAmount}</div>
            <div className="payreq-hero-note">
              {note || mode.heroNote}
            </div>
          </div>

          <div className="payreq-grid">
            <div className="payreq-card">
              <h3>Payment summary</h3>
              <div className="payreq-row">
                <span className="payreq-label">{mode.baseLabel}</span>
                <span className="payreq-value" data-field="base">{baseText}</span>
              </div>
              {gstEnabled ? (
                <div className="payreq-row">
                  <span className="payreq-label">GST @ {totals.gstRate}%</span>
                  <span className="payreq-value" data-field="gst">{gstText}</span>
                </div>
              ) : null}
              <div className="payreq-row">
                <span className="payreq-label">Invoice total</span>
                <span className="payreq-value" data-field="invoice">{totalText}</span>
              </div>
              <div className="payreq-total">
                <span>{mode.totalLabel}</span>
                <strong data-field="payable">{totalText}</strong>
              </div>
              <div className="payreq-row payreq-transfer">
                <span className="payreq-label">Amount for transfer</span>
                <span className="payreq-value" data-field="transfer">{totalText}</span>
              </div>
            </div>

            <div className="payreq-card payreq-qr-card">
              <h3>Scan &amp; pay via UPI</h3>
              <div className="payreq-qr-box">
                {qrSrc
                  ? <img src={qrSrc} alt="" crossOrigin="anonymous" />
                  : <span className="payreq-qr-placeholder">QR CODE</span>}
              </div>
              <div className="payreq-qr-caption">
                {upiQr ? 'Scan with any UPI app – amount is filled in' : 'Scan with any UPI app'}
                {payin.upiId ? <><br />UPI ID: {payin.upiId}</> : null}
              </div>
              <div className="payreq-upi" data-field="upi">Pay {totalText} via UPI</div>
            </div>
          </div>

          <div className="payreq-card payreq-bank">
            <h3>Bank transfer details</h3>
            <div className="payreq-row">
              <span className="payreq-label">Account holder</span>
              <span className="payreq-value">{payin.accountHolder || '—'}</span>
            </div>
            <div className="payreq-row">
              <span className="payreq-label">Bank</span>
              <span className="payreq-value">{payin.bankName || '—'}</span>
            </div>
            <div className="payreq-row">
              <span className="payreq-label">Account number</span>
              <span className="payreq-value">{payin.accountNumber || '—'}</span>
            </div>
            <div className="payreq-row">
              <span className="payreq-label">IFSC code</span>
              <span className="payreq-value">{payin.ifsc || '—'}</span>
            </div>
            <div className="payreq-row">
              <span className="payreq-label">Transfer amount</span>
              <span className="payreq-value" data-field="bank-transfer">{totalText}</span>
            </div>
          </div>

          <div className="payreq-footer">
            <div className="payreq-footer-left">
              <strong>{SELLER.name}</strong> · GSTIN {SELLER.gstin} · {SELLER.website}<br />
              This is a payment request, not a tax invoice. A GST tax invoice is issued once payment is received.
            </div>
            <div className="payreq-thanks">Thank you for your business!</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function PaymentRequestModal({
  client = null,
  /** Amount owed as stored in the CRM: GST is already inside it. */
  amount = 0,
  /** GST % inside `amount`; 0 = no-GST client. */
  gstRate: initialGstRate = 18,
  mode: initialMode = 'advance',
  note = '',
  onClose,
}) {
  const sheetRef = useRef(null)
  const hostRef = useRef(null)
  const [isGeneral, setIsGeneral] = useState(initialMode === 'general')
  // CRM amounts open as "GST already included"; a blank request opens as "Add GST on top".
  const crmAmount = Number(amount) > 0 ? Math.round(Number(amount) * 100) / 100 : 0
  const [amountText, setAmountText] = useState(() => (crmAmount ? String(crmAmount) : ''))
  const [gstRate, setGstRate] = useState(() => String(Number(initialGstRate) || 18))
  const [gstMode, setGstMode] = useState(() => (!(Number(initialGstRate) > 0) ? 'none' : crmAmount ? 'included' : 'on_top'))
  const [gstModeChosen, setGstModeChosen] = useState(false)
  const gstEnabled = gstMode !== 'none'
  function chooseGstMode(key) {
    setGstModeChosen(true)
    setGstMode(key)
  }
  // Prices are quoted before GST: a typed amount means "add GST on top" unless a choice was made.
  // No-GST clients stay on "No GST".
  function typeAmount(value) {
    setAmountText(value)
    if (!gstModeChosen && gstMode === 'included') setGstMode('on_top')
  }
  const [payin, setPayin] = useState(() => getPaymentRequestPayin())
  const [payinOpen, setPayinOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [savedFlash, setSavedFlash] = useState(false)
  const [profile, setProfile] = useState(null)
  const [upiQr, setUpiQr] = useState('')
  const [dueDate, setDueDate] = useState('')
  const issueDate = useMemo(() => new Date(), [])

  // Client's GST billing details — shown on the PDF only when verified.
  useEffect(() => {
    let alive = true
    if (!client?.id) { setProfile(null); return undefined }
    supabase.from('client_billing_profile').select('*').eq('client_id', client.id).maybeSingle()
      .then(({ data }) => { if (alive) setProfile(data || null) })
    return () => { alive = false }
  }, [client?.id])
  const billTo = useMemo(() => billToFromProfile(client, profile), [client, profile])

  useEffect(() => {
    setPayin(getPaymentRequestPayin())
  }, [])

  const mode = isGeneral ? COPY.general : COPY.advance
  const totals = useMemo(
    () => paymentRequestTotals({
      base: amountText,
      gross: gstMode === 'included' ? amountText : null,
      gstRate,
      gstEnabled,
    }),
    [amountText, gstMode, gstRate, gstEnabled]
  )
  const crmDifference = crmAmount ? Math.round((totals.total - crmAmount) * 100) / 100 : 0

  // UPI QR with the exact amount filled in, regenerated whenever the total changes.
  useEffect(() => {
    let alive = true
    const url = upiPayUrl({
      upiId: payin.upiId,
      payeeName: payin.accountHolder,
      amount: totals.total,
      note: billTo.name ? `Dyzen - ${billTo.name}` : 'Dyzen payment',
    })
    if (!url || !(totals.total > 0)) { setUpiQr(''); return undefined }
    QRCode.toDataURL(url, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark: '#212c40', light: '#ffffff' } })
      .then(d => { if (alive) setUpiQr(d) })
      .catch(() => { if (alive) setUpiQr('') })
    return () => { alive = false }
  }, [payin.upiId, payin.accountHolder, totals.total, billTo.name])

  function patchPayin(partial) {
    setPayin(prev => ({ ...prev, ...partial }))
  }

  function persistPayin() {
    const saved = savePaymentRequestPayin(payin)
    setPayin(saved)
    setSavedFlash(true)
    window.setTimeout(() => setSavedFlash(false), 1600)
  }

  async function onQrFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    try {
      const qrDataUrl = await fileToQrDataUrl(file)
      const next = { ...payin, qrDataUrl }
      setPayin(next)
      savePaymentRequestPayin(next)
    } catch (err) {
      setError(err.message || 'Could not use that QR image.')
    }
  }

  function clearQr() {
    const next = { ...payin, qrDataUrl: '' }
    setPayin(next)
    savePaymentRequestPayin(next)
  }

  async function downloadPdf() {
    if (!(totals.base > 0)) {
      setError('Enter a base amount greater than zero before downloading.')
      return
    }

    const sheet = sheetRef.current
    const host = hostRef.current
    if (!sheet || !host) return

    setBusy(true)
    setError(null)
    savePaymentRequestPayin(payin)

    // Briefly bring the capture sheet into a measurable viewport so html2canvas
    // sees live React text (amount/GST), not a broken off-screen snapshot.
    const prev = {
      opacity: host.style.opacity,
      left: host.style.left,
      top: host.style.top,
      zIndex: host.style.zIndex,
      pointerEvents: host.style.pointerEvents,
    }
    host.style.opacity = '0.01'
    host.style.left = '0'
    host.style.top = '0'
    host.style.zIndex = '1'
    host.style.pointerEvents = 'none'

    try {
      if (document.fonts?.ready) await document.fonts.ready
      await waitTwoFrames()

      const imgs = [...sheet.querySelectorAll('img')]
      await Promise.all(imgs.map(img => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve()
        return new Promise(resolve => {
          img.onload = resolve
          img.onerror = resolve
        })
      }))

      // Force current totals onto the sheet right before capture (belt + suspenders).
      const baseText = rupee(totals.base)
      const gstText = rupee(totals.gst)
      const totalText = rupee(totals.total)
      const heroAmount = heroText(totals, gstMode)
      const setField = (name, text) => {
        sheet.querySelectorAll(`[data-field="${name}"]`).forEach(el => {
          el.textContent = text
        })
      }
      setField('hero', heroAmount)
      setField('base', baseText)
      setField('gst', gstText)
      setField('invoice', totalText)
      setField('payable', totalText)
      setField('transfer', totalText)
      setField('upi', `Pay ${totalText} via UPI`)
      setField('bank-transfer', totalText)
      await waitTwoFrames()

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])

      const canvas = await html2canvas(sheet, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: 794,
        height: 1123,
        windowWidth: 794,
        windowHeight: 1123,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        onclone: (_doc, cloned) => {
          const set = (name, text) => {
            cloned.querySelectorAll(`[data-field="${name}"]`).forEach(el => {
              el.textContent = text
            })
          }
          set('hero', heroAmount)
          set('base', baseText)
          set('gst', gstText)
          set('invoice', totalText)
          set('payable', totalText)
          set('transfer', totalText)
          set('upi', `Pay ${totalText} via UPI`)
          set('bank-transfer', totalText)
          cloned.style.width = '794px'
          cloned.style.height = '1123px'
        },
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      // Full-bleed A4 — same approach as dyzen_solar_payment_request_editable.html
      // (no margins / centering that leave empty bands top & bottom).
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight)

      const who = sanitizePdfName(client?.name || client?.company || 'Customer')
      const kind = isGeneral ? 'Payment_Request' : 'Advance_Payment_Request'
      pdf.save(`DYZEN_${kind}_${who}.pdf`)
    } catch (err) {
      console.error(err)
      setError('Could not generate PDF. Try again.')
    } finally {
      host.style.opacity = prev.opacity
      host.style.left = prev.left
      host.style.top = prev.top
      host.style.zIndex = prev.zIndex
      host.style.pointerEvents = prev.pointerEvents
      setBusy(false)
    }
  }

  const clientLine = client
    ? [client.name, client.company].filter(Boolean).join(' · ')
    : null

  return (
    <div className="modal-overlay payreq-overlay" onClick={onClose}>
      <div className="payreq-dialog" onClick={e => e.stopPropagation()}>
        <div className="payreq-dialog-head">
          <div>
            <h2>Payment request PDF</h2>
            <p>{clientLine || 'Enter an amount and download the request to send.'}</p>
          </div>
        </div>

        {error && <div className="login-error" style={{ marginBottom: 12 }}>{error}</div>}

        <section className="payreq-editors">
          <div className="payreq-editors-row">
            <div className="payreq-field">
              <span className="payreq-toggle-label">Payment type</span>
              <label className="payreq-switch">
                <input
                  type="checkbox"
                  checked={isGeneral}
                  onChange={e => setIsGeneral(e.target.checked)}
                />
                <span className="payreq-slider" />
              </label>
              <span className="payreq-chip mode">{mode.modeStatus}</span>
            </div>
          </div>
          <div className="payreq-divider" />
          <div className="payreq-editors-row">
            <div className="payreq-field">
              <label htmlFor="payreq-base">Amount (₹)</label>
              <input
                id="payreq-base"
                type="number"
                min="0"
                step="any"
                value={amountText}
                onChange={e => typeAmount(e.target.value)}
                autoFocus
              />
            </div>
            <div className="payreq-field" style={{ flex: '0 0 88px', minWidth: 88 }}>
              <label htmlFor="payreq-gst-rate">GST %</label>
              <input
                id="payreq-gst-rate"
                className="gst"
                type="number"
                min="0"
                step="0.5"
                value={gstRate}
                disabled={!gstEnabled}
                onChange={e => setGstRate(e.target.value)}
              />
            </div>
          </div>
          <div className="payreq-gst-choice">
            <span className="payreq-toggle-label" id="payreq-gst-choice-label">This amount is</span>
            <div className="segmented" role="group" aria-labelledby="payreq-gst-choice-label">
              {GST_MODES.map(m => (
                <button key={m.key} type="button" aria-pressed={gstMode === m.key}
                  className={gstMode === m.key ? 'segment-on' : ''} onClick={() => chooseGstMode(m.key)}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="payreq-live-total">
            <span>
              {mode.totalLabel}
              <small className="payreq-split">
                {gstMode === 'included' ? `GST already inside: ${rupee(totals.gst)} · Base: ${rupee(totals.base)}`
                  : gstMode === 'on_top' ? `${rupee(totals.base)} + ${rupee(totals.gst)} GST (${totals.gstRate}%)`
                    : 'No GST'}
              </small>
            </span>
            <strong>{rupee(totals.total)}</strong>
          </div>
          {crmDifference !== 0 && (
            <div className="payreq-crm-diff" role="status">
              {rupee(Math.abs(crmDifference))} {crmDifference > 0 ? 'more' : 'less'} than the {rupee(crmAmount)} recorded in the CRM.
            </div>
          )}
          <div className="payreq-editors-row" style={{ marginTop: 10 }}>
            <div className="payreq-field">
              <label htmlFor="payreq-due">Due by (optional)</label>
              <input id="payreq-due" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </div>
          </div>
          <small className="payreq-hint">
            The amount payable above goes into the PDF. Not a tax invoice.
            {client ? (billTo.gstin
              ? ' Client GSTIN and address are printed (verified).'
              : ' Client GSTIN is not printed: none verified for this client yet.') : ''}
          </small>

          <div className="payreq-divider" />
          <div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPayinOpen(v => !v)}
            >
              {payinOpen ? 'Hide bank & QR' : 'Update bank details & QR'}
            </button>
            {savedFlash && (
              <span className="payreq-chip on" style={{ marginLeft: 10 }}>Saved on this device</span>
            )}
            {payinOpen && (
              <>
                <div className="payreq-payin-grid">
                  <div className="payreq-field">
                    <label>Account holder</label>
                    <input
                      value={payin.accountHolder}
                      onChange={e => patchPayin({ accountHolder: e.target.value })}
                    />
                  </div>
                  <div className="payreq-field">
                    <label>Bank</label>
                    <input
                      value={payin.bankName}
                      onChange={e => patchPayin({ bankName: e.target.value })}
                    />
                  </div>
                  <div className="payreq-field">
                    <label>Account number</label>
                    <input
                      value={payin.accountNumber}
                      onChange={e => patchPayin({ accountNumber: e.target.value })}
                    />
                  </div>
                  <div className="payreq-field">
                    <label>IFSC code</label>
                    <input
                      value={payin.ifsc}
                      onChange={e => patchPayin({ ifsc: e.target.value })}
                    />
                  </div>
                  <div className="payreq-field">
                    <label>UPI ID (makes a QR with the amount filled in)</label>
                    <input
                      value={payin.upiId}
                      onChange={e => patchPayin({ upiId: e.target.value })}
                      placeholder="name@upi"
                    />
                  </div>
                </div>
                <div className="payreq-qr-edit">
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                    {payin.qrDataUrl ? 'Replace QR image' : 'Upload QR image'}
                    <input type="file" accept="image/*" hidden onChange={onQrFile} />
                  </label>
                  {payin.qrDataUrl && (
                    <>
                      <img className="payreq-qr-thumb" src={payin.qrDataUrl} alt="QR preview" />
                      <button type="button" className="btn btn-secondary btn-sm" onClick={clearQr}>
                        Remove QR
                      </button>
                    </>
                  )}
                </div>
                <div style={{ marginTop: 10 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={persistPayin}>
                    Save bank & QR
                  </button>
                </div>
                <small className="payreq-hint">
                  Stored on this browser only. Upload the PhonePe / UPI QR you already use.
                </small>
              </>
            )}
          </div>
        </section>

        <div className="payreq-dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={downloadPdf} disabled={busy}>
            {busy ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </div>
      </div>

      {createPortal(
        <PaymentRequestSheet
          sheetRef={sheetRef}
          hostRef={hostRef}
          client={client}
          mode={mode}
          note={note}
          totals={totals}
          gstEnabled={gstEnabled}
          gstMode={gstMode}
          payin={payin}
          billTo={billTo}
          upiQr={upiQr}
          issueDate={issueDate}
          dueDate={dueDate}
        />,
        document.body
      )}
    </div>
  )
}
