// Layout rules for the lead screen (DetailModal): which tabs show for each stage,
// which tab opens first, and the short money line shown in the header for active clients.
import { formatCurrency, todayStr } from '../utils'
import { cadenceLabel, dealPricingModel } from './paymentMath'
import { pickOpenOrNewestDeal, paymentStatusForClient } from './paymentReminders'
import { dueStatus } from './collectionQueue'

const TABS_BY_STAGE = {
  lead:      ['Log', 'History', 'Discovery', 'Nearby'],
  contacted: ['Log', 'History', 'Discovery', 'Nearby'],
  proposal:  ['Log', 'History', 'Discovery', 'Agreement'],
  active:    ['Client', 'Log', 'History', 'Agreement', 'Journal'],
  dead:      ['Log', 'History', 'Discovery'],
}

/** Tabs for the right-hand panel; at most 5 so they fit on one line. */
export function tabsForStage(stage) {
  return TABS_BY_STAGE[stage] || TABS_BY_STAGE.lead
}

/** Tab that opens first: Client for active clients, Log for everyone else. */
export function defaultTabForStage(stage) {
  return tabsForStage(stage)[0]
}

/** Keep the current tab if it still exists for the stage, else fall back to the default. */
export function validTab(tab, stage) {
  return tabsForStage(stage).includes(tab) ? tab : defaultTabForStage(stage)
}

const isVoid = p => Number(p.amount) === 0 || /^void/i.test(String(p.label || ''))

const shortDate = iso => new Date(iso + 'T00:00:00')
  .toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

/**
 * Header money line for an active client.
 * Returns null when the client has no payment plan yet.
 * { plan: '₹5K / Monthly', next: { amount, date, label, tone } | null, status: { label, tone } }
 */
export function clientMoneySummary(clientId, deals, payments, today = todayStr()) {
  const deal = pickOpenOrNewestDeal(clientId, deals, payments, today)
  if (!deal) return null
  const model = dealPricingModel(deal)
  const price = Number(deal.net_price ?? deal.deal_value) || 0
  const plan = model === 'recurring'
    ? `${formatCurrency(price)} / ${cadenceLabel(deal.billing_cadence, deal.custom_interval_months).replace(/ \(.*\)$/, '')}`
    : `${formatCurrency(price)} one-time`

  const dealIds = new Set((deals || []).filter(d => d.client_id === clientId).map(d => d.id))
  const unpaid = (payments || [])
    .filter(p => dealIds.has(p.deal_id) && !p.paid && !isVoid(p))
    .sort((a, b) => String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')))

  let next = null
  if (unpaid.length) {
    const p = unpaid[0]
    const st = dueStatus(p.due_date, today)
    next = {
      amount: Number(p.amount) || 0,
      date: p.due_date || null,
      label: p.due_date
        ? `${formatCurrency(p.amount)} due ${st.key === 'today' ? 'today' : shortDate(p.due_date)}`
        : `${formatCurrency(p.amount)} unpaid`,
      tone: st.key === 'overdue' ? 'danger' : st.key === 'today' || st.key === 'soon' ? 'warn' : 'muted',
    }
  } else if (model === 'recurring' && deal.reminder_enabled !== false && deal.next_reminder_at) {
    const st = dueStatus(deal.next_reminder_at, today)
    next = {
      amount: price,
      date: deal.next_reminder_at,
      label: `Next bill ${st.key === 'today' ? 'today' : shortDate(deal.next_reminder_at)}`,
      tone: st.key === 'overdue' ? 'danger' : st.key === 'today' ? 'warn' : 'muted',
    }
  }

  const s = paymentStatusForClient(clientId, deals, payments, today)
  return { plan, next, status: { label: s.label, tone: s.tone } }
}
