import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { ALL_STAGES, TEMPERATURES, SOURCES, TASK_TYPES } from '../stages'
import { waLink, formatDateTime, todayStr, formatPhoneDisplay, samePhone, daysFromToday } from '../utils'
import { SmartNoteDumper } from './LeadIntelligencePanel'
import ClientTab from './ClientTab'
import DiscoveryTab from './DiscoveryTab'
import { LeadContactsSection, DialedPicker } from './lead/PhoneNumbers'
import { DistrictField } from './lead/DistrictField'
import { NearbyClients } from './lead/NearbyClients'
import { AgreementTab } from './agreement/AgreementTab'
import { JournalTab } from './journal/JournalTab'
import { PortalInstalls } from './lead/PortalInstalls'

const DEBRIEF_FIELDS = [
  { n: 1, key: 'wanted', hint: 'What I wanted from this call' },
  { n: 2, key: 'got',    hint: 'What I got (+ what DIDN’T happen)' },
  { n: 3, key: 'why',    hint: 'One cause, in their words' },
  { n: 4, key: 'next',   hint: 'One rule for next time' },
]

const LOG_METHODS = ['Phone call', 'WhatsApp', 'Email', 'In person']

// Fields compared to decide whether the lead form has unsaved changes.
const EDITABLE_FIELDS = [
  'name','stage','phone','email','company','business_type',
  'next_action','next_action_due','next_action_time','notes','temperature',
  'potential_revenue','proposal_value','source','website','pain_point','district',
  'current_solution','objection',
  'discovery_team_size','discovery_monthly_leads','discovery_current_tool',
  'discovery_lost_deals','discovery_decision_maker','discovery_switch_openness',
  'discovery_completed_at'
]

function getLastMethod() {
  try { return localStorage.getItem('lastLogMethod') || 'Phone call' } catch { return 'Phone call' }
}

export default function DetailModal({ client, contactLogs, tasks = [], onSave, onPostLogUpdate, onDelete, onLogContact, onClose, saving }) {
  const [form, setForm] = useState({ ...client })
  const [logMethod, setLogMethod] = useState(getLastMethod)
  const [logWhatHappened, setLogWhatHappened] = useState('')
  // Post-call debrief (hot/warm contacted & proposal leads) — saved as numbered lines at the top of the log
  const [debrief, setDebrief] = useState({ wanted: '', got: '', why: '', next: '' })
  const [logProgress, setLogProgress] = useState(false)
  const [logWhatNext, setLogWhatNext]         = useState('')
  const [logDue, setLogDue]                   = useState('')
  const [logTime, setLogTime]                  = useState('')
  const [showSmartDump, setShowSmartDump]     = useState(false)
  const [rightTab, setRightTab]               = useState('Log')
  const [saveWarning, setSaveWarning]         = useState(null)
  const [altContacts, setAltContacts]         = useState([])

  // Last number actually dialed for this lead (from the call history)
  const lastDialedLog = useMemo(
    () => [...contactLogs]
      .filter(l => l.dialed_phone)
      .sort((a, b) => String(b.contacted_at).localeCompare(String(a.contacted_at)))[0] || null,
    [contactLogs]
  )
  const dialNumbers = useMemo(() => {
    const list = []
    if (form.phone) list.push({ key: 'main', label: 'Main number', phone: form.phone })
    altContacts.forEach(c => {
      if (c.phone && !list.some(n => samePhone(n.phone, c.phone))) {
        list.push({ key: c.id, label: c.name || c.designation || 'Alternate', phone: c.phone })
      }
    })
    return list
  }, [form.phone, altContacts])
  const [dialedPhone, setDialedPhone] = useState(null)
  // Default to the number dialed last time (if it's still on file), else the main number
  const effectiveDialed = dialedPhone
    || (lastDialedLog && dialNumbers.some(n => samePhone(n.phone, lastDialedLog.dialed_phone)) ? lastDialedLog.dialed_phone : null)
    || form.phone || null
  const lastDialedLabel = lastDialedLog
    ? (dialNumbers.find(n => samePhone(n.phone, lastDialedLog.dialed_phone))?.label || 'removed number')
    : null
  const firstInputRef = useRef(null)

  function handleSetLogMethod(m) {
    setLogMethod(m)
    try { localStorage.setItem('lastLogMethod', m) } catch {}
  }

  const isDirty = useMemo(() => EDITABLE_FIELDS.some(k => {
    const a = form[k] == null ? '' : String(form[k])
    const b = client[k] == null ? '' : String(client[k])
    return a !== b
  }), [form, client])

  const showDebrief = ['contacted', 'proposal'].includes(form.stage) && ['hot', 'warm'].includes(form.temperature)
  const debriefText = showDebrief
    ? DEBRIEF_FIELDS.filter(f => debrief[f.key].trim()).map(f => `${f.n} ${f.key}: ${debrief[f.key].trim()}`).join('\n')
    : ''
  const fullLogNote = [debriefText, logWhatHappened.trim()].filter(Boolean).join('\n\n')
  const hasLog = fullLogNote.length > 0

  function set(key, val) { setForm(f => ({ ...f, [key]: val })) }

  const wa        = waLink(client.phone)
  const emailLink = client.email ? `mailto:${client.email}` : null

  // Unified save: saves contact fields + log entry (if What happened has text)
  const handleSave = useCallback(async () => {
    const hasLog = fullLogNote.length > 0

    // Build post-log field updates
    const postUpdates = {}
    if (hasLog) {
      postUpdates.last_contacted_at = new Date().toISOString()
      if (logWhatNext.trim()) postUpdates.next_action = logWhatNext.trim()
      if (logDue) postUpdates.next_action_due = logDue
      if (logDue && logTime) postUpdates.next_action_time = logTime
      else if (logDue && !logTime) postUpdates.next_action_time = null
      if (form.stage === 'lead') postUpdates.stage = 'contacted'
    }

    // Merge postUpdates into form so onSave writes everything in ONE DB call.
    // This eliminates the race condition where two separate writes to the same
    // clients row would stomp each other depending on which lands last.
    const mergedForm = hasLog ? { ...form, ...postUpdates } : { ...form }

    // Apply optimistic local update immediately
    if (hasLog) setForm(f => ({ ...f, ...postUpdates }))

    // Run field save + log insert in parallel
    // Field save carries postUpdates merged in so there's only ONE clients write.
    const tasks = []
    if (isDirty || hasLog) tasks.push(onSave(mergedForm))
    if (hasLog) tasks.push(onLogContact(client.id, logMethod, fullLogNote, logWhatNext.trim() || null, logProgress,
      logMethod === 'Phone call' ? effectiveDialed : null))

    try {
      await Promise.all(tasks)
    } catch (err) {
      // Surface any error rather than silently dropping it
      console.error('Save failed:', err)
    }

    // Notify parent of post-log updates so it can update local state
    // (stage flip, next action, last_contacted_at) — done AFTER the DB
    // write so the parent refetch doesn't stomp our changes.
    if (hasLog && Object.keys(postUpdates).length > 0) {
      onPostLogUpdate(client.id, postUpdates)
    }

    onClose()
  }, [form, isDirty, fullLogNote, logWhatNext, logDue, logTime, logMethod, logProgress, effectiveDialed, onSave, onPostLogUpdate, onLogContact, onClose, client])

  useEffect(() => {
    function handleKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); handleSave() }
      if (e.key === 'Escape') {
        if (isDirty || hasLog) { if (window.confirm('You have unsaved changes. Close anyway?')) onClose() }
        else onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [handleSave, isDirty, hasLog, onClose])

  function handleBackdropClick(e) {
    if (e.target !== e.currentTarget) return
    if (isDirty || hasLog) { if (window.confirm('You have unsaved changes. Close anyway?')) onClose() }
    else onClose()
  }

  function handleAIApply({ whatHappened, whatNext, dueDate, stage, temperature, painPoint }) {
    setLogWhatHappened(whatHappened || '')
    setLogWhatNext(whatNext || '')
    setLogDue(dueDate || '')
    setShowSmartDump(false)
    if (stage)       set('stage', stage)
    if (temperature) set('temperature', temperature)
    if (painPoint)   set('pain_point', painPoint)
    setRightTab('Log')
  }

  function renderLogEntry(log) {
    let whatHappened, whatNext
    if (log.note_what_happened != null) {
      whatHappened = log.note_what_happened
      whatNext     = log.note_what_next
    } else if (log.note) {
      const parts  = log.note.split('\n→ Next: ')
      whatHappened = parts[0]
      whatNext     = parts[1] || null
    }
    return (
      <div key={log.id} className="history-item">
        <div className="history-method">
          {log.method}
          {log.progress && (
            <span
              title="Marked as progress"
              style={{
                marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: '#16a34a',
                background: 'rgba(22,163,74,0.1)', borderRadius: 4, padding: '1px 5px'
              }}
            >
              📈 progress
            </span>
          )}
        </div>
        {log.dialed_phone && (
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
            📞 {dialNumbers.find(n => samePhone(n.phone, log.dialed_phone))?.label || 'Dialed'} · {formatPhoneDisplay(log.dialed_phone)}
          </div>
        )}
        {whatHappened && <div className="history-note">{whatHappened}</div>}
        {whatNext && <div className="history-next-action">→ {whatNext}</div>}
        <div className="history-time">{formatDateTime(log.contacted_at)}</div>
      </div>
    )
  }

  // Save button label changes based on what will happen
  const saveLabel = saving
    ? 'Saving...'
    : hasLog
      ? 'Save + Log'
      : 'Save'

  return (
    <div className="overlay" onClick={handleBackdropClick}>
      <div className="modal modal-lg">

        {/* Header */}
        <div className="detail-header">
          <div>
            <div className="modal-title" style={{ margin: 0 }}>{client.name}</div>
            {client.company && <div className="detail-company">{client.company}</div>}
          </div>
          <div className="detail-header-actions">
            {wa && (
              <button
                className="btn btn-whatsapp btn-sm"
                onClick={e => { e.stopPropagation(); window.open(wa, 'whatsapp') }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                WhatsApp
              </button>
            )}
            {emailLink && (
              <a href={emailLink} className="btn btn-email btn-sm" onClick={e => e.stopPropagation()}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="4" width="20" height="16" rx="2"/>
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                </svg>
                Email
              </a>
            )}
          </div>
        </div>

        {/* Two-column grid */}
        <div className="detail-grid detail-grid-wide">

          {/* Left: fields */}
          <div className="detail-fields">
            <div className="field-row">
              <div className="field">
                <label>Name</label>
                <input ref={firstInputRef} value={form.name || ''} onChange={e => set('name', e.target.value)} />
              </div>
              <div className="field">
                <label>Stage</label>
                <select value={form.stage} onChange={e => set('stage', e.target.value)}>
                  {ALL_STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label>Temperature</label>
                <select value={form.temperature || ''} onChange={e => set('temperature', e.target.value)}>
                  <option value="">—</option>
                  {TEMPERATURES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Source</label>
                <select value={form.source || ''} onChange={e => set('source', e.target.value)}>
                  <option value="">—</option>
                  {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="section-label">Contact</div>
            <div className="field-row">
              <div className="field">
                <label>Phone</label>
                <input value={form.phone || ''} onChange={e => set('phone', e.target.value)} placeholder="Mobile number" />
              </div>
              <div className="field">
                <label>Email</label>
                <input value={form.email || ''} onChange={e => set('email', e.target.value)} placeholder="Email address" />
              </div>
            </div>

            {/* Additional contacts — other people at this company you may speak to */}
            <LeadContactsSection
              clientId={client.id}
              mainPhone={form.phone}
              onContactsChange={setAltContacts}
              lastDialed={dialNumbers.length > 1 ? lastDialedLog : null}
              lastDialedLabel={lastDialedLabel}
              onDial={setDialedPhone}
            />

            <div className="section-label">Business</div>
            <div className="field-row">
              <div className="field">
                <label>Company</label>
                <input value={form.company || ''} onChange={e => set('company', e.target.value)} placeholder="Business name" />
              </div>
              <div className="field">
                <label>Business type</label>
                <input value={form.business_type || ''} onChange={e => set('business_type', e.target.value)} placeholder="e.g. FMCG Distributor" />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label>Potential revenue (₹)</label>
                <input value={form.potential_revenue || ''} onChange={e => set('potential_revenue', e.target.value)} placeholder="e.g. 50000" type="number" />
              </div>
              <div className="field">
                <label>Website</label>
                <input value={form.website || ''} onChange={e => set('website', e.target.value)} placeholder="https://..." />
              </div>
            </div>

            <DistrictField client={client} value={form.district || ''} onChange={v => set('district', v)} />

            <PortalInstalls client={client} />

            <div className="section-label">Strategy</div>
            {form.stage === 'proposal' && (
              <div className="field">
                <label>Proposal value (₹)</label>
                <input
                  type="number"
                  value={form.proposal_value || ''}
                  onChange={e => set('proposal_value', e.target.value ? Number(e.target.value) : null)}
                  placeholder="Amount quoted in proposal"
                />
              </div>
            )}
            <div className="field">
              <label>Pain point</label>
              <input value={form.pain_point || ''} onChange={e => set('pain_point', e.target.value)} placeholder="What problem are they trying to solve?" />
            </div>
            <div className="field">
              <label>Current solution</label>
              <input value={form.current_solution || ''} onChange={e => set('current_solution', e.target.value)} placeholder="What CRM / tool are they using now?" />
            </div>
            <div className="field">
              <label>Main objection</label>
              <input value={form.objection || ''} onChange={e => set('objection', e.target.value)} placeholder="Price too high, needs approval, etc." />
            </div>

            <div className="section-label">Notes</div>
            <div className="field">
              <textarea value={form.notes || ''} onChange={e => set('notes', e.target.value)} placeholder="Context, observations, address, city, anything relevant..." rows={4} />
            </div>
          </div>

          {/* Right: tabbed panel */}
          <div className="detail-history detail-history-wide" style={{ position: 'relative' }}>


            {/* Field-save-failed warning — persists until dismissed, since it's
                important enough that it shouldn't auto-fade like the success flash */}
            {saveWarning && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'var(--warning-bg)', color: 'var(--warning)',
                fontSize: 12, fontWeight: 600,
                padding: '8px 10px', borderRadius: 6, marginBottom: 10,
              }}>
                <span style={{ flex: 1 }}>⚠ {saveWarning}</span>
                <button onClick={() => setSaveWarning(null)} style={{ background: 'none', border: 'none', color: 'var(--warning)', cursor: 'pointer', fontWeight: 700 }}>×</button>
              </div>
            )}

            {/* Tab bar */}
            {(() => {
              const tabs = ['Log', 'History', 'Nearby', 'Discovery',
                ...(['proposal', 'active'].includes(client.stage) ? ['Agreement'] : []),
                ...(client.stage === 'active' ? ['Client', 'Journal'] : [])]
              
              return (
                <div style={{ display: 'flex', gap: 2, marginBottom: 12, background: 'var(--bg-light)', borderRadius: 8, padding: 3, flexShrink: 0 }}>
                  {tabs.map(tab => (
                    <button
                      key={tab}
                      onClick={() => setRightTab(tab)}
                      style={{
                        flex: 1, padding: '5px 0', fontSize: 12, fontWeight: 600,
                        border: 'none', borderRadius: 6, cursor: 'pointer',
                        background: rightTab === tab ? 'var(--bg-white)' : 'transparent',
                        color: rightTab === tab ? 'var(--primary)' : 'var(--text-light)',
                        boxShadow: rightTab === tab ? 'var(--shadow-sm)' : 'none',
                        transition: 'all 0.15s',
                      }}
                    >
                      {tab === 'Nearby' ? '📍 Nearby' : tab}
                      {tab === 'History' && contactLogs.length > 0 && (
                        <span style={{
                          marginLeft: 4, fontSize: 10, background: 'var(--border-light)',
                      color: 'var(--text-muted)', borderRadius: 10, padding: '0 5px',
                    }}>
                      {contactLogs.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
              )
            })()}

            {/* Tab: Log */}
            {rightTab === 'Log' && (
              <div style={{ overflowY: 'auto', flex: 1, minHeight: 0, paddingRight: 2 }}>
                {(form.next_action || form.next_action_due) && (
                  <div className="next-action-summary" style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 3, fontWeight: 500 }}>NEXT ACTION</div>
                    {form.next_action && <div style={{ fontSize: 13, color: 'var(--text1)' }}>{form.next_action}</div>}
                    {form.next_action_due && (
                      <div style={{ fontSize: 12, color: form.next_action_due < todayStr() ? 'var(--danger)' : 'var(--text2)', marginTop: 2 }}>
                        Due: {new Date(form.next_action_due + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {form.next_action_time && <span style={{ marginLeft: 6, fontWeight: 600 }}>@ {form.next_action_time}</span>}
                      </div>
                    )}
                  </div>
                )}

                {/* Read-only view of tasks attached to this lead — created/managed from the Tasks tab */}
                {tasks.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 4, fontWeight: 500 }}>OPEN TASKS</div>
                    {tasks.map(t => {
                      const info = TASK_TYPES.find(tt => tt.key === t.task_type) || TASK_TYPES[TASK_TYPES.length - 1]
                      return (
                        <div key={t.id} style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          fontSize: 12, padding: '5px 8px', marginBottom: 4,
                          background: 'var(--bg-light)', borderRadius: 6,
                        }}>
                          <span>{info.emoji}</span>
                          <span style={{ flex: 1 }}>
                            {info.label}{t.note ? ` — ${t.note}` : ''}
                          </span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {new Date(t.due_date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                            {t.due_time && ` @ ${t.due_time}`}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  <button
                    onClick={() => setShowSmartDump(false)}
                    style={{
                      flex: 1, padding: '6px 0', fontSize: 12, fontWeight: 600,
                      border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer',
                      background: !showSmartDump ? 'var(--primary)' : 'transparent',
                      color: !showSmartDump ? '#fff' : 'var(--text-light)',
                    }}
                  >
                    Manual log
                  </button>
                  <button
                    onClick={() => setShowSmartDump(true)}
                    style={{
                      flex: 1, padding: '6px 0', fontSize: 12, fontWeight: 600,
                      border: '1px solid var(--primary)', borderRadius: 6, cursor: 'pointer',
                      background: showSmartDump ? 'var(--primary)' : 'transparent',
                      color: showSmartDump ? '#fff' : 'var(--primary)',
                    }}
                  >
                    ✦ AI parse
                  </button>
                </div>

                {showSmartDump && (
                  <SmartNoteDumper
                    client={client}
                    contactLogs={contactLogs}
                    onApply={handleAIApply}
                  />
                )}

                {!showSmartDump && (
                  <div className="log-form log-form-rich">
                    <div className="log-method-row" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {LOG_METHODS.map(m => (
                        <button
                          key={m}
                          className={`log-method-btn ${logMethod === m ? 'active' : ''}`}
                          onClick={() => handleSetLogMethod(m)}
                        >
                          {m}
                        </button>
                      ))}
                      <div
                        onClick={() => setLogProgress(p => !p)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 5, marginLeft: 4,
                          cursor: 'pointer', userSelect: 'none', padding: '3px 0'
                        }}
                      >
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, border: '2px solid',
                          borderColor: logProgress ? '#16a34a' : 'var(--border)',
                          background: logProgress ? '#16a34a' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                        }}>
                          {logProgress && <span style={{ color: '#fff', fontSize: 11, fontWeight: 900, lineHeight: 1 }}>✓</span>}
                        </div>
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: logProgress ? '#16a34a' : 'var(--text-light)' }}>
                          Progress
                        </span>
                      </div>
                    </div>

                    {logMethod === 'Phone call' && (
                      <DialedPicker numbers={dialNumbers} value={effectiveDialed} onChange={setDialedPhone} />
                    )}

                    {showDebrief && (
                      <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--bg-light)', borderRadius: 8, borderLeft: '3px solid var(--primary)' }}>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--primary)', letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 6 }}>After-call debrief</div>
                        {DEBRIEF_FIELDS.map(f => (
                          <div key={f.key} style={{ display: 'grid', gridTemplateColumns: '82px 1fr', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-body)', fontFamily: 'ui-monospace, Menlo, monospace', whiteSpace: 'nowrap' }}>{f.n} {f.key}:</span>
                            <input value={debrief[f.key]} placeholder={f.hint}
                              onChange={e => setDebrief(d => ({ ...d, [f.key]: e.target.value }))}
                              style={{ fontSize: 12.5, padding: '5px 8px' }} />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="field" style={{ marginTop: 10 }}>
                      <label style={{ fontSize: 12, color: 'var(--text2)' }}>What happened?</label>
                      <textarea
                        value={logWhatHappened}
                        onChange={e => setLogWhatHappened(e.target.value)}
                        placeholder="Describe the conversation, outcome, objections..."
                        rows={3}
                      />
                    </div>

                    <div className="field">
                      <label style={{ fontSize: 12, color: 'var(--text2)' }}>What happens next?</label>
                      <input
                        value={logWhatNext}
                        onChange={e => setLogWhatNext(e.target.value)}
                        placeholder="Specific next step..."
                      />
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                        Updates the card's next action when saved
                      </div>
                    </div>

                    <div className="field">
                      <label style={{ fontSize: 12, color: 'var(--text2)' }}>Due date</label>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <button className={`quick-date-btn ${logDue === daysFromToday(0) ? 'active' : ''}`} onClick={() => setLogDue(daysFromToday(0))}>Today</button>
                        <button className={`quick-date-btn ${logDue === daysFromToday(1) ? 'active' : ''}`} onClick={() => setLogDue(daysFromToday(1))}>Tomorrow</button>
                        <button className={`quick-date-btn ${logDue === daysFromToday(7) ? 'active' : ''}`} onClick={() => setLogDue(daysFromToday(7))}>+7 days</button>
                        <input type="date" value={logDue} onChange={e => setLogDue(e.target.value)} style={{ flex: 1, minWidth: 120 }} />
                        {logDue && (
                          <input
                            type="time"
                            value={logTime}
                            onChange={e => setLogTime(e.target.value)}
                            title="Optional call time — leave blank for anytime"
                            style={{ fontSize: 12, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', fontFamily: 'var(--font)', minWidth: 100 }}
                          />
                        )}
                        {logTime && <button onClick={() => setLogTime('')} title="Clear time" style={{ fontSize: 11, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>✕</button>}
                      </div>
                      {logDue && !logTime && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>Time is optional — leave blank for anytime</div>
                      )}
                    </div>

                    {/* No separate Save Log button — the footer Save handles everything */}
                    {hasLog && (
                      <div style={{ fontSize: 11, color: 'var(--primary)', marginTop: 6, fontWeight: 500 }}>
                        ↓ Click Save to save fields + log this interaction
                      </div>
                    )}
                  </div>
                )}

                {showSmartDump && logWhatHappened && (
                  <div className="log-form log-form-rich" style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', marginBottom: 8 }}>
                      ✦ AI-filled — review and save
                    </div>
                    <div className="log-method-row" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {LOG_METHODS.map(m => (
                        <button key={m} className={`log-method-btn ${logMethod === m ? 'active' : ''}`} onClick={() => setLogMethod(m)}>{m}</button>
                      ))}
                      <div onClick={() => setLogProgress(p => !p)} style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 4, cursor: 'pointer', userSelect: 'none', padding: '3px 0' }}>
                        <div style={{ width: 16, height: 16, borderRadius: 4, border: '2px solid', borderColor: logProgress ? '#16a34a' : 'var(--border)', background: logProgress ? '#16a34a' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {logProgress && <span style={{ color: '#fff', fontSize: 11, fontWeight: 900, lineHeight: 1 }}>✓</span>}
                        </div>
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: logProgress ? '#16a34a' : 'var(--text-light)' }}>Progress</span>
                      </div>
                    </div>

                    {logMethod === 'Phone call' && (
                      <DialedPicker numbers={dialNumbers} value={effectiveDialed} onChange={setDialedPhone} />
                    )}
                    <div className="field" style={{ marginTop: 8 }}>
                      <label style={{ fontSize: 12, color: 'var(--text2)' }}>What happened?</label>
                      <textarea value={logWhatHappened} onChange={e => setLogWhatHappened(e.target.value)} rows={3} />
                    </div>
                    <div className="field">
                      <label style={{ fontSize: 12, color: 'var(--text2)' }}>What happens next?</label>
                      <input value={logWhatNext} onChange={e => setLogWhatNext(e.target.value)} />
                    </div>
                    <div className="field">
                      <label style={{ fontSize: 12, color: 'var(--text2)' }}>Due date</label>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <button className={`quick-date-btn ${logDue === daysFromToday(0) ? 'active' : ''}`} onClick={() => setLogDue(daysFromToday(0))}>Today</button>
                        <button className={`quick-date-btn ${logDue === daysFromToday(1) ? 'active' : ''}`} onClick={() => setLogDue(daysFromToday(1))}>Tomorrow</button>
                        <button className={`quick-date-btn ${logDue === daysFromToday(7) ? 'active' : ''}`} onClick={() => setLogDue(daysFromToday(7))}>+7 days</button>
                        <input type="date" value={logDue} onChange={e => setLogDue(e.target.value)} style={{ flex: 1, minWidth: 120 }} />
                        {logDue && (
                          <input
                            type="time"
                            value={logTime}
                            onChange={e => setLogTime(e.target.value)}
                            title="Optional call time — leave blank for anytime"
                            style={{ fontSize: 12, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', fontFamily: 'var(--font)', minWidth: 100 }}
                          />
                        )}
                        {logTime && <button onClick={() => setLogTime('')} title="Clear time" style={{ fontSize: 11, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>✕</button>}
                      </div>
                      {logDue && !logTime && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>Time is optional — leave blank for anytime</div>
                      )}
                    </div>
                    {hasLog && (
                      <div style={{ fontSize: 11, color: 'var(--primary)', marginTop: 6, fontWeight: 500 }}>
                        ↓ Click Save to save fields + log this interaction
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab: History */}
            {rightTab === 'History' && (
              <div className="history-list">
                {contactLogs.length === 0 ? (
                  <div className="empty-history">No contact history yet</div>
                ) : (
                  contactLogs.map(log => renderLogEntry(log))
                )}
              </div>
            )}

            {/* Tab: Nearby — nearest active clients, to name on the call */}
            {rightTab === 'Nearby' && <NearbyClients client={client} />}

            {/* Tab: Discovery — PSDM qualification checks (new experiment, table qual_checks) */}
            {rightTab === 'Discovery' && <DiscoveryTab client={client} />}
            {rightTab === 'Agreement' && <AgreementTab client={client} />}
            {rightTab === 'Journal' && <JournalTab client={client} />}

            {rightTab === 'Client' && (
              <ClientTab client={client} />
            )}
          </div>
        </div>

        {/* Footer — single Save button handles everything */}
        <div className="modal-actions">
          {client.stage !== 'dead' && (
            <button className="btn btn-danger btn-sm" onClick={() => onDelete(client.id)} disabled={saving}>
              Mark dead
            </button>
          )}
          <div className="spacer" />
          <button className="btn btn-secondary" onClick={() => {
            if (isDirty || hasLog) { if (window.confirm('You have unsaved changes. Close anyway?')) onClose() }
            else onClose()
          }}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saveLabel} <span style={{ opacity: 0.6, fontSize: 11 }}>⌘S</span>
          </button>
        </div>
      </div>
    </div>
  )
}
