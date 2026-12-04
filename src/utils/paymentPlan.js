// What a saved payment plan writes to the database, as plain functions (no Supabase here).
// PaymentRecordModal validates the form, calls these, and does the inserts/updates.
// Pinned by tests/paymentPlan.test.js.
import {
  roundMoney, computeNextReminder, computeNextReminderAfterFirstMonth,
  recomputeNextReminderFromSchedule, periodEnd, cadenceLabel,
  legacyPaymentType, legacySubscriptionType,
} from './paymentMath'
import { addDays } from '../utils'

/**
 * The deals row for a validated plan.
 * Next reminder: with a first-month extra the regular cycle starts one period later;
 * when editing, a changed cadence/start/first-month recomputes it from the schedule,
 * otherwise the existing reminder is kept.
 */
export function buildDealRow({ data, client, existingDeal = null, today }) {
  const start = data.billing_start_date || today
  const firstMonth = data.pricing_model === 'recurring' ? roundMoney(Number(data.first_month_amount) || 0) : 0
  const cadenceChanged = !!(existingDeal && data.pricing_model === 'recurring' && (
    existingDeal.billing_cadence !== data.billing_cadence
    || Number(existingDeal.custom_interval_months || 0) !== Number(data.custom_interval_months || 0)
    || (existingDeal.billing_start_date || existingDeal.subscription_start) !== start
    || Number(existingDeal.first_month_amount || 0) !== firstMonth
  ))

  let nextRem = null
  if (data.pricing_model === 'recurring') {
    if (firstMonth > 0) {
      nextRem = computeNextReminderAfterFirstMonth(start, data.billing_cadence, data.custom_interval_months, today)
    } else if (existingDeal && cadenceChanged) {
      nextRem = recomputeNextReminderFromSchedule(start, data.billing_cadence, data.custom_interval_months, today)
    } else if (existingDeal?.next_reminder_at && !cadenceChanged) {
      nextRem = existingDeal.next_reminder_at
    } else {
      nextRem = computeNextReminder(start, data.billing_cadence, data.custom_interval_months, today)
    }
  }

  const dealRow = {
    client_id: client.id,
    product_sold: data.product_sold,
    pricing_model: data.pricing_model,
    list_price: data.list_price,
    discount_percent: data.discount_percent,
    discount_amount: data.discount_amount,
    net_price: data.net_price,
    monthly_price: data.monthly_price,
    net_monthly_price: data.net_monthly_price,
    billing_cadence: data.billing_cadence,
    custom_interval_months: data.custom_interval_months,
    billing_start_date: start,
    next_reminder_at: nextRem,
    reminder_enabled: !!data.reminder_enabled,
    first_month_amount: firstMonth > 0 ? firstMonth : null,
    currency: 'INR',
    deal_value: data.net_price,
    payment_type: legacyPaymentType(data.pricing_model),
    subscription_type: legacySubscriptionType(data.pricing_model, data.billing_cadence),
    subscription_start: start,
    delivery_status: existingDeal?.delivery_status ?? false,
  }
  return { dealRow, start, firstMonth }
}

/** The "First month" payment row (paid/paid_at are set by the caller). */
export function firstMonthRow(dealId, start, amount) {
  return {
    deal_id: dealId,
    label: 'First month',
    amount,
    due_date: start,
    kind: 'first_month',
    period_start: start,
    period_end: periodEnd(start, '1m', 1),
  }
}

/** The first regular payment row for a new plan (one-time close payment or first recurring period). */
export function firstPaymentRow({ dealId, data, start, today }) {
  const recurring = data.pricing_model === 'recurring'
  return {
    deal_id: dealId,
    label: recurring ? `${cadenceLabel(data.billing_cadence, data.custom_interval_months)} fee` : 'Deal close payment',
    amount: data.net_price,
    due_date: start,
    paid: !!data.mark_paid_today,
    paid_at: data.mark_paid_today ? today : null,
    kind: recurring ? 'recurring_period' : 'one_time',
    period_start: start,
    period_end: recurring ? periodEnd(start, data.billing_cadence, data.custom_interval_months) : start,
  }
}

/** Default onboarding checklist: five steps, one week apart from the billing start. */
export function defaultOnboardingSteps(clientId, start) {
  const labels = ['Onboarding call', 'Setup & data migration', 'Training session', 'Go-live', 'Client handoff']
  return labels.map((step_label, i) => ({
    client_id: clientId,
    step_order: i,
    step_label,
    due_date: addDays(start, i * 7),
  }))
}

/**
 * Won-deal rule: what the client row gets once a plan is saved.
 * potential_revenue = the finalized amount (sum of net_price over all the client's deals,
 * so a second project adds to the first); the client is tagged `app-user`.
 * Returns null when nothing would change.
 */
export function wonClientPatch(client, deals) {
  const total = roundMoney((deals || []).reduce((s, d) => s + (Number(d.net_price) || 0), 0))
  const tags = Array.isArray(client.tags) ? client.tags : []
  const patch = {}
  if (Number(client.potential_revenue) !== total) patch.potential_revenue = total
  if (!tags.includes('app-user')) patch.tags = [...tags, 'app-user']
  return Object.keys(patch).length ? patch : null
}
