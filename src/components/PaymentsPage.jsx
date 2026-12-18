import { useMemo, useState } from 'react'
import { supabase } from '../supabase'
import { formatCurrency, todayStr } from '../utils'
import { CADENCE_OPTIONS } from '../utils/paymentMath'
import { buildCollectionQueue, confirmPayloadFromItem, filterCollectionQueue, summarizeCollectionQueue } from '../utils/collectionQueue'
import { markCollectionItemPaid, undoMarkCollectionPaid } from '../utils/markCollectionPaid'
import { getRequirePaymentPlan, setRequirePaymentPlan } from '../utils/crmPolicies'
import PaymentRecordModal from './PaymentRecordModal'
import RecordPaymentConfirm from './RecordPaymentConfirm'
import CollectionQueueList from './CollectionQueueList'
import PaymentToast from './PaymentToast'
import PaymentRequestModal from './PaymentRequestModal'
import { requestDraftFromQueueItem } from '../utils/paymentRequestSettings'
import { PlansTable, HistoryTable, MissingTable } from './payments/PaymentTables'

const AGING_CHIPS = [
  { key: 'all', label: 'All due' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Next 7 days' },
]

export default function PaymentsPage({
  clients = [],
  deals = [],
  payments = [],
  onOpenClient,
  onRefresh,
  onExport,
  onRequirePlanChange,
}) {
  const today = todayStr()

  const [view, setView] = useState('inbox') // inbox | plans | history | missing
  const [aging, setAging] = useState('all')
  const [search, setSearch] = useState('')
  const [modelFilter, setModelFilter] = useState('all')
  const [cadenceFilter, setCadenceFilter] = useState('all')
  const [showMoreFilters, setShowMoreFilters] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [editPrompt, setEditPrompt] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [requirePlan, setRequirePlan] = useState(() => getRequirePaymentPlan())
  const [statusBusyId, setStatusBusyId] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [busyKey, setBusyKey] = useState(null)
  const [toast, setToast] = useState(null) // { undo, clientName, amount, label }
  const [toastUndoBusy, setToastUndoBusy] = useState(false)
  const [hiddenKeys, setHiddenKeys] = useState(() => new Set())
  const [requestPdf, setRequestPdf] = useState(null)

  const clientById = useMemo(() => {
    const map = {}
    clients.forEach(c => { map[c.id] = c })
    return map
  }, [clients])

  const paymentsByDeal = useMemo(() => {
    const map = {}
    payments.forEach(p => {
      if (!map[p.deal_id]) map[p.deal_id] = []
      map[p.deal_id].push(p)
    })
    return map
  }, [payments])

  const plans = useMemo(() => {
    return deals.map(deal => {
      const client = clientById[deal.client_id]
      const rows = paymentsByDeal[deal.id] || []
      const unpaid = rows.filter(p => !p.paid)
      const unpaidBalance = unpaid.reduce((s, p) => s + (Number(p.amount) || 0), 0)
      const hasOverduePayment = unpaid.some(p => p.due_date && p.due_date < today)
      const reminderOverdue = deal.reminder_enabled && deal.next_reminder_at && deal.next_reminder_at < today
      const model = deal.pricing_model
        || (deal.subscription_type === 'one_time' ? 'one_time' : deal.subscription_type ? 'recurring' : null)
      return {
        deal,
        client,
        model,
        unpaidBalance,
        hasOverduePayment,
        reminderOverdue,
      }
    }).filter(p => p.client)
  }, [deals, clientById, paymentsByDeal, today])

  const activeWithoutPlan = useMemo(() => {
    const dealClientIds = new Set(deals.map(d => d.client_id))
    return clients.filter(c => c.stage === 'active' && !dealClientIds.has(c.id))
  }, [clients, deals])

  /** Unified collection queue — shared with TodayView. */
  const collectionQueue = useMemo(
    () => buildCollectionQueue({ payments, deals, clients, today, horizonDays: 7 }),
    [payments, deals, clients, today]
  )

  const inboxItems = useMemo(
    () => filterCollectionQueue(collectionQueue, { aging, search, today })
      .filter(item => !hiddenKeys.has(item.key)),
    [collectionQueue, aging, search, today, hiddenKeys]
  )

  const inboxTotals = useMemo(
    () => summarizeCollectionQueue(collectionQueue, today),
    [collectionQueue, today]
  )

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase()
    return plans.filter(({ deal, client, model }) => {
      if (modelFilter !== 'all' && model !== modelFilter) return false
      if (cadenceFilter !== 'all') {
        if (model !== 'recurring') return false
        if ((deal.billing_cadence || '') !== cadenceFilter) return false
      }
      if (q) {
        const hay = `${client?.name || ''} ${client?.company || ''} ${deal.product_sold || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [plans, modelFilter, cadenceFilter, search])

  const historyRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...payments]
      .map(p => {
        const deal = deals.find(d => d.id === p.deal_id)
        const client = deal ? clientById[deal.client_id] : null
        return { payment: p, deal, client }
      })
      .filter(r => r.client)
      .filter(r => {
        if (modelFilter !== 'all') {
          const model = r.deal?.pricing_model
            || (r.deal?.subscription_type === 'one_time' ? 'one_time' : r.deal?.subscription_type ? 'recurring' : null)
          if (model !== modelFilter) return false
        }
        if (q) {
          const hay = `${r.client?.name || ''} ${r.client?.company || ''} ${r.payment.label || ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => String(b.payment.paid_at || b.payment.due_date || b.payment.created_at || '')
        .localeCompare(String(a.payment.paid_at || a.payment.due_date || a.payment.created_at || '')))
  }, [payments, deals, clientById, modelFilter, search])

  function openEdit(client, deal = null) {
    setEditPrompt({ client, existingDeal: deal, mode: deal ? 'edit' : 'new' })
  }

  function askMarkPaid(item) {
    setConfirm(confirmPayloadFromItem(item))
  }

  function askMarkInvoice(payment) {
    const deal = deals.find(d => d.id === payment.deal_id)
    const client = deal ? clientById[deal.client_id] : null
    askMarkPaid({
      kind: 'invoice',
      payment,
      deal,
      client,
      amount: payment.amount,
      label: payment.label || 'Payment',
      dueDate: payment.due_date,
    })
  }

  async function handleUndoPaid(payment) {
    setActionError(null)
    setStatusBusyId(payment.id)
    try {
      const { error } = await supabase
        .from('payments')
        .update({ paid: false, paid_at: null })
        .eq('id', payment.id)
      if (error) throw error
      onRefresh?.()
    } catch (err) {
      setActionError(err?.message || 'Failed to undo payment')
    } finally {
      setStatusBusyId(null)
    }
  }

  async function handleTogglePaymentStatus(payment) {
    if (payment.paid) {
      await handleUndoPaid(payment)
      return
    }
    askMarkInvoice(payment)
  }

  async function handleConfirmPayment() {
    if (!confirm) return
    setConfirmBusy(true)
    setActionError(null)
    const itemKey = confirm.type === 'renewal'
      ? `renew-${confirm.deal?.id}`
      : `pay-${confirm.payment?.id}`
    setBusyKey(itemKey)
    try {
      const result = await markCollectionItemPaid({
        kind: confirm.type === 'renewal' ? 'renewal' : 'invoice',
        payment: confirm.payment,
        deal: confirm.deal,
        client: confirm.client,
        label: confirm.label,
        amount: confirm.amount,
      }, today)
      setHiddenKeys(prev => new Set(prev).add(itemKey))
      setConfirm(null)
      setToast({
        undo: result.undo,
        clientName: result.clientName || confirm.client?.name,
        amount: result.amount ?? confirm.amount,
        label: result.label || confirm.label,
      })
      onRefresh?.()
    } catch (err) {
      setActionError(err?.message || 'Failed to mark paid')
    } finally {
      setConfirmBusy(false)
      setBusyKey(null)
    }
  }

  async function handleToastUndo() {
    if (!toast?.undo) return
    setToastUndoBusy(true)
    setActionError(null)
    try {
      await undoMarkCollectionPaid(toast.undo)
      setHiddenKeys(new Set())
      setToast(null)
      onRefresh?.()
    } catch (err) {
      setActionError(err?.message || 'Failed to undo')
    } finally {
      setToastUndoBusy(false)
    }
  }

  const secondaryLinks = [
    { key: 'inbox', label: 'Collections' },
    { key: 'plans', label: 'Clients with plans' },
    { key: 'history', label: 'History' },
    {
      key: 'missing',
      label: activeWithoutPlan.length > 0
        ? `${activeWithoutPlan.length} need a plan`
        : 'Need a plan',
      alert: activeWithoutPlan.length > 0,
    },
  ]

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
        gap: 16, marginBottom: 14, flexWrap: 'wrap',
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Payments</h1>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--text-muted)' }}>
            {inboxTotals.count === 0 ? (
              <>Nothing to collect right now</>
            ) : (
              <>
                <span style={{ fontWeight: 700, color: inboxTotals.overdueCount ? 'var(--warning)' : 'var(--text)' }}>
                  {formatCurrency(inboxTotals.amount)}
                </span>
                {' '}to collect
                {inboxTotals.overdueCount > 0 && (
                  <>
                    {' · '}
                    <span style={{ fontWeight: 700, color: 'var(--error)' }}>
                      {inboxTotals.overdueCount} overdue
                    </span>
                  </>
                )}
              </>
            )}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary btn-sm"
            type="button"
            onClick={() => setRequestPdf({ client: null, amount: 0, mode: 'general', note: '' })}
          >
            New request PDF
          </button>
          <button className="btn btn-secondary btn-sm" type="button" onClick={() => onExport?.()}>
            Export CSV
          </button>
          <button className="btn btn-secondary btn-sm" type="button" onClick={() => onRefresh?.()}>
            Refresh
          </button>
        </div>
      </div>

      {/* Secondary destinations (not equal tabs) */}
      <div style={{
        display: 'flex', gap: 4, marginBottom: 16, flexWrap: 'wrap',
        borderBottom: '1px solid var(--border-light)', paddingBottom: 10,
      }}>
        {secondaryLinks.map(link => (
          <button
            key={link.key}
            type="button"
            onClick={() => {
              setView(link.key)
              if (link.key === 'inbox') setShowMoreFilters(false)
            }}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: view === link.key ? 700 : 500,
              color: view === link.key
                ? 'var(--text)'
                : link.alert ? 'var(--error)' : 'var(--text-muted)',
              padding: '4px 10px',
              borderRadius: 6,
              textDecoration: view === link.key ? 'none' : 'underline',
              textUnderlineOffset: 3,
              backgroundColor: view === link.key ? 'var(--bg-light)' : 'transparent',
            }}
          >
            {link.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div className="login-error" style={{ marginBottom: 12 }}>{actionError}</div>
      )}

      {/* Inbox toolbar */}
      {view === 'inbox' && (
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center',
          marginBottom: 14,
        }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {AGING_CHIPS.map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setAging(chip.key)}
                style={{
                  fontSize: 12,
                  fontWeight: aging === chip.key ? 700 : 500,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: `1px solid ${aging === chip.key ? 'var(--selected)' : 'var(--border)'}`,
                  background: aging === chip.key ? 'var(--selected)' : 'var(--bg-white)',
                  color: aging === chip.key ? '#fff' : 'var(--text)',
                  cursor: 'pointer',
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search client or company…"
            style={{ flex: '1 1 160px', minWidth: 140, fontSize: 13 }}
          />
        </div>
      )}

      {/* Plans / History toolbar */}
      {(view === 'plans' || view === 'history') && (
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center',
          marginBottom: 14,
        }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search…"
            style={{ flex: '1 1 160px', minWidth: 140, fontSize: 13 }}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowMoreFilters(v => !v)}
          >
            {showMoreFilters ? 'Hide filters' : 'More filters'}
          </button>
          {showMoreFilters && (
            <>
              <select value={modelFilter} onChange={e => setModelFilter(e.target.value)} style={{ fontSize: 13 }}>
                <option value="all">All models</option>
                <option value="one_time">One-time</option>
                <option value="recurring">Recurring</option>
              </select>
              {view === 'plans' && (
                <select value={cadenceFilter} onChange={e => setCadenceFilter(e.target.value)} style={{ fontSize: 13 }}>
                  <option value="all">All cadences</option>
                  {CADENCE_OPTIONS.map(c => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>
      )}

      {view === 'inbox' && (
        <CollectionQueueList
          items={inboxItems}
          today={today}
          onOpenClient={onOpenClient}
          onMarkPaid={askMarkPaid}
          onRequestPdf={item => setRequestPdf(requestDraftFromQueueItem(item))}
          busyKey={busyKey}
          emptyTitle={
            collectionQueue.length === 0
              ? 'Nothing to collect'
              : 'No matches for this filter'
          }
          emptyHint={
            collectionQueue.length === 0
              ? (activeWithoutPlan.length > 0
                ? 'All open amounts are settled. Some active clients still need a plan.'
                : 'All open amounts are settled. You’re caught up.')
              : 'Try All due, clear search, or switch aging chips.'
          }
          emptyAction={
            collectionQueue.length === 0 && activeWithoutPlan.length > 0 ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setView('missing')}>
                {activeWithoutPlan.length} client{activeWithoutPlan.length === 1 ? '' : 's'} need a plan
              </button>
            ) : collectionQueue.length > 0 ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setAging('all'); setSearch('') }}>
                Show all due
              </button>
            ) : null
          }
        />
      )}

      {view === 'plans' && (
        <PlansTable
          rows={filteredPlans}
          today={today}
          onOpenClient={onOpenClient}
          onEditPlan={openEdit}
        />
      )}

      {view === 'history' && (
        <HistoryTable
          rows={historyRows}
          today={today}
          onOpenClient={onOpenClient}
          onToggleStatus={handleTogglePaymentStatus}
          statusBusyId={statusBusyId}
        />
      )}

      {view === 'missing' && (
        <MissingTable
          rows={activeWithoutPlan}
          onOpenClient={onOpenClient}
          onAddPlan={client => openEdit(client, null)}
        />
      )}

      {/* Advanced — policy toggle tucked away */}
      <div style={{ marginTop: 28, borderTop: '1px solid var(--border-light)', paddingTop: 12 }}>
        <button
          type="button"
          onClick={() => setShowAdvanced(v => !v)}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            fontSize: 12, color: 'var(--text-muted)', padding: 0,
          }}
        >
          {showAdvanced ? '▾ Advanced' : '▸ Advanced'}
        </button>
        {showAdvanced && (
          <label style={{
            display: 'flex', alignItems: 'center', gap: 8,
            fontSize: 12, cursor: 'pointer', marginTop: 10,
            color: 'var(--text-muted)',
          }}>
            <input
              type="checkbox"
              checked={requirePlan}
              onChange={e => {
                const v = setRequirePaymentPlan(e.target.checked)
                setRequirePlan(v)
                onRequirePlanChange?.(v)
              }}
            />
            Require payment plan when moving a lead to Active
          </label>
        )}
      </div>

      {editPrompt && (
        <PaymentRecordModal
          client={editPrompt.client}
          existingDeal={editPrompt.existingDeal}
          mode={editPrompt.mode || (editPrompt.existingDeal ? 'edit' : 'new')}
          requirePlan={requirePlan && !editPrompt.existingDeal}
          onSkip={() => setEditPrompt(null)}
          onSaved={() => {
            setEditPrompt(null)
            onRefresh?.()
          }}
        />
      )}

      {requestPdf && (
        <PaymentRequestModal
          client={requestPdf.client}
          amount={requestPdf.amount}
          mode={requestPdf.mode}
          note={requestPdf.note}
          onClose={() => setRequestPdf(null)}
        />
      )}

      <RecordPaymentConfirm
        open={!!confirm}
        type={confirm?.type}
        client={confirm?.client}
        amount={confirm?.amount}
        label={confirm?.label}
        dueDate={confirm?.dueDate}
        busy={confirmBusy}
        onConfirm={handleConfirmPayment}
        onCancel={() => !confirmBusy && setConfirm(null)}
      />

      <PaymentToast
        open={!!toast}
        clientName={toast?.clientName}
        amount={toast?.amount}
        onUndo={toast?.undo ? handleToastUndo : null}
        undoBusy={toastUndoBusy}
        onDismiss={() => setToast(null)}
      />
    </div>
  )
}
