import { ALL_STAGES, TEMPERATURES } from '../../stages'
import { formatPhoneDisplay, waLink } from '../../utils'
import { useState } from 'react'
import { CopyNumber } from './PhoneNumbers'
import { WaTemplateSend } from './WaTemplateSend'

// ── Lead screen header: who this is, where they stand, and how to reach them ──
// Name and company are edited in the Business section; here they are only shown.

const TONE = {
  danger: { color: 'var(--error)', bg: 'var(--error-bg)' },
  warn:   { color: 'var(--warning)', bg: 'var(--warning-bg)' },
  ok:     { color: 'var(--success)', bg: 'var(--success-bg)' },
  muted:  { color: 'var(--text-light)', bg: 'var(--bg-light)' },
}

export function Pill({ children, color = 'var(--text-light)', bg = 'var(--bg-light)', title }) {
  return (
    <span className="lead-pill" title={title} style={{ color, background: bg }}>{children}</span>
  )
}

const WaIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
)
const MailIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
  </svg>
)

export function LeadHeader({ form, money, onDial }) {
  const [waSend, setWaSend] = useState(false)
  const stage = ALL_STAGES.find(s => s.key === form.stage)
  const temp = TEMPERATURES.find(t => t.key === form.temperature)
  const isActive = form.stage === 'active'
  const wa = waLink(form.phone)
  const phone = form.phone ? form.phone.replace(/\s/g, '') : null

  return (
    <div className="lead-header">
      <div className="lead-header-who">
        <div className="lead-header-name">{form.company || form.name || 'Unnamed lead'}</div>
        {form.company && form.name && form.name !== form.company && <div className="lead-header-company">{form.name}</div>}
        <div className="lead-header-pills">
          {stage && <Pill color={stage.text} bg={`${stage.color}1A`}>{stage.label}</Pill>}
          {!isActive && temp && <Pill color={temp.text} bg={`${temp.color}14`}>{temp.emoji} {temp.label}</Pill>}
          {form.source && <Pill>{form.source}</Pill>}
          {form.district && <Pill>📍 {form.district}</Pill>}
        </div>
        {isActive && (
          <div className="lead-header-money">
            {money ? (
              <>
                <span className="lead-money-plan">{money.plan}</span>
                {money.next && <Pill {...TONE[money.next.tone]}>{money.next.label}</Pill>}
                <Pill {...TONE[money.status.tone]}>{money.status.label}</Pill>
              </>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>No payment plan yet: add one in the Client tab</span>
            )}
          </div>
        )}
      </div>

      <div className="lead-header-actions">
        {phone && (
          <div className="lead-header-phone">
            <a href={`tel:${phone}`} onClick={e => { e.stopPropagation(); onDial?.(form.phone) }} title="Call main number">
              📞 {formatPhoneDisplay(form.phone)}
            </a>
            <CopyNumber phone={form.phone} />
          </div>
        )}
        <div className="lead-header-buttons">
          {wa && (
            <button className="btn btn-whatsapp btn-sm" onClick={e => { e.stopPropagation(); window.open(wa, 'whatsapp') }}>
              <WaIcon /> WhatsApp
            </button>
          )}
          {phone && form.id && (
            <button className="btn btn-secondary btn-sm" title="Send an approved WhatsApp template from your API number" onClick={e => { e.stopPropagation(); setWaSend(true) }}>
              <WaIcon /> Template
            </button>
          )}
          {waSend && <WaTemplateSend client={form} onClose={() => setWaSend(false)} />}
          {form.email && (
            <a href={`mailto:${form.email}`} className="btn btn-email btn-sm" onClick={e => e.stopPropagation()}>
              <MailIcon /> Email
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
