import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'

// ── PSDM qualification checks ─────────────────────────────────────────────
// Separate experiment from the old Discovery fields on `clients`.
// History lives in `qual_checks` (append-only); `qual_checks_latest` = latest row per check.

/** S passes automatically when installs/month is at least this. */
export const MIN_INSTALLS_PER_MONTH = 10
/** A check older than this is dimmed with a "re-check" hint. */
export const STALE_AFTER_DAYS = 60

export const QUAL_CHECKS = [
  {
    key: 'P', title: 'Pain',
    prompt: 'Abhi quotation, stock ya file tracking mein sabse zyada time kahan jaata hai? → Isse mahine mein kitna nuksaan hota hai?',
    passHint: 'Names one headache AND puts a cost on it',
  },
  {
    key: 'S', title: 'Size',
    prompt: 'Mahine mein kitne installations ho rahe hain?',
    passHint: `Installs/month ≥ ${MIN_INSTALLS_PER_MONTH} (passes automatically from the number)`,
  },
  {
    key: 'D', title: 'Decider',
    prompt: 'Software ka final decision aap lete ho, ya koi aur bhi saath mein dekhega?',
    passHint: 'Owner is on the call or agreed to join the demo. "Team will contact you" = FAIL',
  },
  {
    key: 'M', title: 'Money now',
    prompt: 'Abhi kisi software pe kharcha ho raha hai? Solar Ladder, Excel wala staff, location app?',
    passHint: 'Already pays for a tool, or puts a ₹ number on the pain',
  },
]

export const QUAL_STATUSES = {
  demo_ready:  { label: 'Demo-ready',  color: 'var(--success)', bg: 'var(--success-bg)', next: 'Book the demo' },
  get_missing: { label: 'Get missing', color: 'var(--warning)', bg: 'var(--warning-bg)', next: '10-min follow-up call to get the missing checks — not a demo yet' },
  close_out:   { label: 'Close out',   color: 'var(--error)', bg: 'var(--error-bg)', next: 'Follow up in 60–90 days' },
  not_started: { label: 'Not started', color: 'var(--text-muted)', bg: 'var(--bg-light)', next: 'Ask the 4 PSDM questions on the next call' },
}
export const QUAL_STATUS_ORDER = ['demo_ready', 'get_missing', 'close_out', 'not_started']

/**
 * Status from the LATEST entry of each check.
 * @param {Record<string, {passed: boolean}>} latest  keyed by 'P'|'S'|'D'|'M'
 */
export function computeQualStatus(latest) {
  const recorded = QUAL_CHECKS.filter(c => latest?.[c.key])
  if (recorded.length === 0) return 'not_started'
  const passCount = QUAL_CHECKS.filter(c => latest[c.key]?.passed).length
  const dPass = !!latest.D?.passed
  if (passCount >= 3 && dPass) return 'demo_ready'
  if (passCount === 2 || (passCount === 3 && !dPass)) return 'get_missing'
  return 'close_out' // 0–1 pass
}

export function isStale(recordedAt) {
  if (!recordedAt) return false
  return (Date.now() - new Date(recordedAt).getTime()) > STALE_AFTER_DAYS * 86400000
}

// ── Shared store: latest checks for every client, loaded once ─────────────
let latestByClient = {}       // { [clientId]: { P: row, S: row, ... } }
let loaded = false
let loading = null
const listeners = new Set()
const emit = () => listeners.forEach(l => l())

export function refreshQualChecks() {
  if (loading) return loading
  loading = (async () => {
    const next = {}
    const PAGE = 1000
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('qual_checks_latest')
        .select('client_id, check_key, passed, installs_per_month, recorded_at')
        .order('client_id')
        .order('check_key') // tie-breaker: several rows per client, pages must not overlap
        .range(from, from + PAGE - 1)
      if (error) { console.error('qual_checks_latest', error); loading = null; return }
      ;(data || []).forEach(r => { (next[r.client_id] ??= {})[r.check_key] = r })
      if (!data || data.length < PAGE) break
    }
    latestByClient = next
    loaded = true
    loading = null
    emit()
  })()
  return loading
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Map of clientId → latest checks. Loads on first use. */
export function useQualLatest() {
  const snap = useSyncExternalStore(subscribe, () => latestByClient)
  useEffect(() => { if (!loaded && !loading) refreshQualChecks() }, [])
  return snap
}

/** Status key for one client from the shared store. */
export function qualStatusOf(latestMap, clientId) {
  return computeQualStatus(latestMap?.[clientId])
}

/** Append a new check entry (never updates or deletes). */
export async function recordQualCheck({ clientId, key, passed, note, installs }) {
  const row = {
    client_id: clientId,
    check_key: key,
    passed,
    note: note?.trim() || null,
    installs_per_month: key === 'S' && installs !== '' && installs != null ? Number(installs) : null,
  }
  const { data, error } = await supabase.from('qual_checks').insert(row).select().single()
  if (error) throw error
  refreshQualChecks()
  return data
}
