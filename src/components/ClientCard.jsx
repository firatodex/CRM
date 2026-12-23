import { formatDue, formatRelativeTime, formatCurrency, waLink, todayStr } from '../utils'
import { TEMPERATURES } from '../stages'
import { useQualLatest, qualStatusOf } from '../qualChecks'
import { QualStatusBadge } from './DiscoveryTab'
import { IcPhone } from './mobile/icons'

export default function ClientCard({ client, installs, onClick, onDragStart }) {
  const due = client.next_action_due ? formatDue(client.next_action_due) : null
  const wa = waLink(client.phone)
  const temp = TEMPERATURES.find(t => t.key === client.temperature)
  const lastContact = formatRelativeTime(client.last_contacted_at)
  const isOverdue = client.next_action_due && client.next_action_due < todayStr()
  // Company first: it is what he recognises on a call list. The person goes underneath.
  const title = client.company || client.name
  const subtitle = [client.company && client.company !== client.name ? client.name : null, client.business_type]
    .filter(Boolean).join(' · ')
  const qualLatest = useQualLatest()
  const qualStatus = qualStatusOf(qualLatest, client.id)

  return (
    <div
      className={`card ${isOverdue ? 'card-overdue' : ''}`}
      onClick={() => onClick(client)}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        onDragStart(client)
      }}
    >
      <div className="card-top-row">
        <div className="card-who">
          <div className="card-name-row">
            {temp && <span className="temp-badge" title={temp.label}>{temp.emoji}</span>}
            <span className="card-name" title={title}>{title}</span>
            {client.progress_count > 0 && (
              <span className="card-progress"
                title={`${client.progress_count} call${client.progress_count > 1 ? 's' : ''} marked as progress`}>
                📈 {client.progress_count}
              </span>
            )}
          </div>
          {subtitle && <div className="card-company">{subtitle}</div>}
        </div>
        <div className="card-quick">
        {client.phone && (
          <a className="card-call" href={`tel:${String(client.phone).replace(/[^\d+]/g, '')}`}
            aria-label="Call" title="Call" onClick={e => e.stopPropagation()}>
            <IcPhone />
          </a>
        )}
        {wa && (
          <button
            className="wa-btn"
            title="WhatsApp"
            aria-label="WhatsApp"
            onClick={e => {
              e.stopPropagation()
              window.open(wa, 'whatsapp')
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
          </button>
        )}
        </div>
      </div>

      {client.next_action && (
        <div className="card-action" title={client.next_action}><span>{client.next_action}</span></div>
      )}

      <div className="card-footer">
        {due && (
          <span className={`due-chip ${due.cls}`}>
            {due.label}
            {client.next_action_time && <span> @ {client.next_action_time}</span>}
          </span>
        )}
        {client.potential_revenue && (
          <span className="card-revenue">{formatCurrency(client.potential_revenue)}</span>
        )}
        {lastContact && <span className="card-last-contact">Last: {lastContact}</span>}
        {installs?.total != null && (
          <span className="card-installs" title="PM Surya Ghar: total installs in Gujarat">
            ☀ {Number(installs.total).toLocaleString('en-IN')} total
          </span>
        )}
        {installs?.added != null && (
          <span className={`card-installs ${installs.added > 0 ? 'card-installs-up' : ''}`}
            title={`PM Surya Ghar: ${installs.added} installs added last month · ${installs.total} total (Gujarat)`}>
            {installs.added > 0 ? `+${installs.added}` : installs.added} last month
          </span>
        )}
        <span style={{ marginLeft: 'auto' }} title="PSDM qualification status"><QualStatusBadge status={qualStatus} /></span>
      </div>
    </div>
  )
}
