import { useState, useEffect, useCallback, useMemo } from 'react'
import { ALL_STAGES, TEMPERATURES, SOURCES, TASK_TYPES } from '../stages'
import { formatDateTime, todayStr, formatPhoneDisplay, samePhone, daysFromToday } from '../utils'
import { SmartNoteDumper } from './LeadIntelligencePanel'
import ClientTab from './ClientTab'
import DiscoveryTab from './DiscoveryTab'
import { LeadContactsSection, DialedPicker } from './lead/PhoneNumbers'
import { DistrictField } from './lead/DistrictField'
import { NearbyClients } from './lead/NearbyClients'
import { AgreementTab } from './agreement/AgreementTab'
import { JournalTab } from './journal/JournalTab'
import { PortalInstalls } from './lead/PortalInstalls'
import { LeadHeader } from './lead/LeadHeader'
import { FoldSection } from './lead/FoldSection'
import { ProgressToggle } from './lead/ProgressToggle'
import { CallInsightPlus } from './lead/CallInsightPlus'
import { CallBrief } from './lead/CallBrief'
import { supabase } from '../supabase'
import { tabsForStage, defaultTabForStage, validTab, clientMoneySummary } from '../utils/leadLayout'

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

export default function DetailModal({ client, contactLogs, tasks = [], deals = [], payments = [], onSave, onPostLogUpdate, onDelete, onLogContact, onClose, saving }) {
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
  const [rightTab, setRightTab]               = useState(() => defaultTabForStage(client.stage))
  const [saveWarning, setSaveWarning]         = useState(null)
  const [altContacts, setAltContacts]         = useState([])
  const [insights, setInsights]               = useState([])

  // Echo/Claude call analysis for this lead (read-only; fails quietly)
  useEffect(() => {
    let cancelled = false
    supabase.from('call_insights').select('*').eq('client_id', client.id)
      .then(({ data, error }) => { if (!cancelled && !error && data) setInsights(data) })
    return () => { cancelled = true }
  }, [client.id])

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

  // Tabs follow the saved stage (Agreement/Journal need the client to be saved as proposal/active)
  const tabs = tabsForStage(client.stage)
  const tab = validTab(rightTab, client.stage)
  const money = useMemo(
    () => (client.stage === 'active' ? clientMoneySummary(client.id, deals, payments) : null),
    [client.stage, client.id, deals, payments]
  )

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
            <span className="card-progress" title="Marked as progress">
              📈 progress
            </span>
          )}
        </div>
        {log.dialed_phone && (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            📞 {dialNumbers.find(n => samePhone(n.phone, log.dialed_phone))?.label || 'Dialed'} · {formatPhoneDisplay(log.dialed_phone)}
          </div>
        )}
        {whatHappened && <div className="history-note">{whatHappened}</div>}
        {whatNext && <div className="history-next-action">→ {whatNext}</div>}
        <CallInsightPlus insight={insights.find(i => i.contact_log_id === log.id)} />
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
      <div className="modal modal-lg lead-modal">

        <LeadHeader form={form} money={money} onDial={setDialedPhone} />
        {['lead', 'contacted'].includes(client.stage) && <CallBrief client={client} />}

        {/* Two-column grid */}
        <div className="detail-grid lead-grid">

          {/* Left: fields, grouped into folding sections */}
          <div className="detail-fields">
            <div className="field-row">
              <div className="field">
                <label>Stage</label>
                <select value={form.stage} onChange={e => set('stage', e.target.value)}>
                  {ALL_STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </div>
              {form.stage !== 'active' && (
                <div className="field">
                  <label>Temperature</label>
                  <select value={form.temperature || ''} onChange={e => set('temperature', e.target.value)}>
                    <option value="">—</option>
                    {TEMPERATURES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
                  </select>
                </div>
              )}
            </div>

            <FoldSection title="Contact" summary={[formatPhoneDisplay(form.phone), form.email, altContacts.length ? `+${altContacts.length} more` : null].filter(Boolean).join(' · ')}>
              {/* Main number plus other people at this company you may speak to */}
              <LeadContactsSection
                clientId={client.id}
                mainPhone={form.phone}
                onMainPhoneChange={v => set('phone', v)}
                onContactsChange={setAltContacts}
                lastDialed={dialNumbers.length > 1 ? lastDialedLog : null}
                lastDialedLabel={lastDialedLabel}
                onDial={setDialedPhone}
              />
              <div className="field">
                <label>Email</label>
                <input value={form.email || ''} onChange={e => set('email', e.target.value)} placeholder="Email address" />
              </div>
            </FoldSection>

            <PortalInstalls client={client} />

            <FoldSection title="Business" summary={[form.company, form.business_type, form.district].filter(Boolean).join(' · ')}>
              <div className="field-row">
                <div className="field">
                  <label>Contact name</label>
                  <input value={form.name || ''} onChange={e => set('name', e.target.value)} />
                </div>
                <div className="field">
                  <label>Company</label>
                  <input value={form.company || ''} onChange={e => set('company', e.target.value)} placeholder="Business name" />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Business type</label>
                  <input value={form.business_type || ''} onChange={e => set('business_type', e.target.value)} placeholder="e.g. Solar EPC" />
                </div>
                <div className="field">
                  <label>Source</label>
                  <select value={form.source || ''} onChange={e => set('source', e.target.value)}>
                    <option value="">—</option>
                    {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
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
            </FoldSection>

            <FoldSection title="Notes" summary={form.notes ? String(form.notes).slice(0, 60) : 'None yet'}>
              <div className="field">
                <textarea value={form.notes || ''} onChange={e => set('notes', e.target.value)} placeholder="Context, observations, address, city, anything relevant..." rows={4} />
              </div>
            </FoldSection>
          </div>

          {/* Right: tabbed panel */}
          <div className="detail-history lead-panel" style={{ position: 'relative' }}>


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

            {/* Tab bar: only the tabs that matter for this stage, always on one line */}
            <div className="lead-tabs" role="tablist">
              {tabs.map(t => (
                <button key={t} type="button" role="tab" aria-selected={tab === t}
                  className={`lead-tab ${tab === t ? 'lead-tab-on' : ''}`} onClick={() => setRightTab(t)}>
                  {t}
                  {t === 'History' && contactLogs.length > 0 && <span className="lead-tab-count">{contactLogs.length}</span>}
                </button>
              ))}
            </div>

            {/* Tab: Log */}
            {tab === 'Log' && (
              <div style={{ overflowY: 'auto', flex: 1, minHeight: 0, paddingRight: 2 }}>
                {(form.next_action || form.next_action_due) && (
                  <div className="next-action-summary">
                    <span className="next-action-label">Next action</span>
                    {form.next_action && <span className="next-action-text">{form.next_action}</span>}
                    {form.next_action_due && (
                      <span className={`due-chip ${form.next_action_due < todayStr() ? 'overdue' : ''}`}>
                        Due: {new Date(form.next_action_due + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {form.next_action_time && <span> @ {form.next_action_time}</span>}
                      </span>
                    )}
                  </div>
                )}

                {/* Read-only view of tasks attached to this lead — created/managed from the Tasks tab */}
                {tasks.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div className="debrief-title">Open tasks</div>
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

                <div className="segmented">
                  <button type="button" className={!showSmartDump ? 'segment-on' : ''} onClick={() => setShowSmartDump(false)}>
                    Manual log
                  </button>
                  <button type="button" className={showSmartDump ? 'segment-on' : ''} onClick={() => setShowSmartDump(true)}>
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
                    <div className="log-method-row">
                      {LOG_METHODS.map(m => (
                        <button
                          key={m}
                          className={`log-method-btn ${logMethod === m ? 'active' : ''}`}
                          onClick={() => handleSetLogMethod(m)}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    <ProgressToggle on={logProgress} onToggle={() => setLogProgress(p => !p)} />

                    {logMethod === 'Phone call' && (
                      <DialedPicker numbers={dialNumbers} value={effectiveDialed} onChange={setDialedPhone} />
                    )}

                    {showDebrief && (
                      <div className="debrief">
                        <div className="debrief-title">After-call debrief</div>
                        <div className="debrief-grid">
                          {DEBRIEF_FIELDS.map(f => (
                            <label key={f.key} className="debrief-row">
                              <span>{f.n} {f.key}</span>
                              <input value={debrief[f.key]} placeholder={f.hint} title={f.hint}
                                onChange={e => setDebrief(d => ({ ...d, [f.key]: e.target.value }))} />
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="field">
                      <label>What happened?</label>
                      <textarea
                        value={logWhatHappened}
                        onChange={e => setLogWhatHappened(e.target.value)}
                        placeholder="Describe the conversation, outcome, objections..."
                        rows={2}
                      />
                    </div>

                    <div className="field log-next">
                      <label>What happens next?</label>
                      <input
                        value={logWhatNext}
                        onChange={e => setLogWhatNext(e.target.value)}
                        placeholder="Specific next step..." title="Becomes the next action on the card when saved"
                      />
                    </div>

                    <div className="field log-due">
                      <label>Due date</label>
                      <div className="due-row">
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
                        {logTime && <button onClick={() => setLogTime('')} title="Clear time" style={{ fontSize: 11.5, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>✕</button>}
                      </div>
                      {logDue && !logTime && (
                        <div className="field-hint">Time is optional — leave blank for anytime</div>
                      )}
                    </div>

                    {/* No separate Save Log button — the footer Save handles everything */}
                    {hasLog && (
                      <div className="log-ready">
                        Ready: Save + Log stores the fields and this call
                      </div>
                    )}
                  </div>
                )}

                {showSmartDump && logWhatHappened && (
                  <div className="log-form log-form-rich" style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--link)', marginBottom: 8 }}>
                      ✦ AI-filled — review and save
                    </div>
                    <div className="log-method-row">
                      {LOG_METHODS.map(m => (
                        <button key={m} className={`log-method-btn ${logMethod === m ? 'active' : ''}`} onClick={() => setLogMethod(m)}>{m}</button>
                      ))}
                    </div>

                    <ProgressToggle on={logProgress} onToggle={() => setLogProgress(p => !p)} />

                    {logMethod === 'Phone call' && (
                      <DialedPicker numbers={dialNumbers} value={effectiveDialed} onChange={setDialedPhone} />
                    )}
                    <div className="field">
                      <label>What happened?</label>
                      <textarea value={logWhatHappened} onChange={e => setLogWhatHappened(e.target.value)} rows={3} />
                    </div>
                    <div className="field log-next">
                      <label>What happens next?</label>
                      <input value={logWhatNext} onChange={e => setLogWhatNext(e.target.value)} />
                    </div>
                    <div className="field log-due">
                      <label>Due date</label>
                      <div className="due-row">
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
                        {logTime && <button onClick={() => setLogTime('')} title="Clear time" style={{ fontSize: 11.5, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>✕</button>}
                      </div>
                      {logDue && !logTime && (
                        <div className="field-hint">Time is optional — leave blank for anytime</div>
                      )}
                    </div>
                    {hasLog && (
                      <div className="log-ready">
                        Ready: Save + Log stores the fields and this call
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab: History */}
            {tab === 'History' && (
              <div className="history-list">
                {contactLogs.length === 0 ? (
                  <div className="empty-history">No contact history yet</div>
                ) : (
                  contactLogs.map(log => renderLogEntry(log))
                )}
              </div>
            )}

            {/* Tab: Nearby — nearest active clients, to name on the call */}
            {tab === 'Nearby' && <NearbyClients client={client} />}

            {/* Tab: Discovery — PSDM qualification checks (new experiment, table qual_checks) */}
            {tab === 'Discovery' && <DiscoveryTab client={client} />}
            {tab === 'Agreement' && <AgreementTab client={client} />}
            {tab === 'Journal' && <JournalTab client={client} />}

            {tab === 'Client' && (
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
          <button className="btn btn-primary btn-save" onClick={handleSave} disabled={saving}>
            {saveLabel} <span className="btn-shortcut">⌘S</span>
          </button>
        </div>
      </div>
    </div>
  )
}
