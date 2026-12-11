import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { todayStr } from '../utils'

/**
 * Loads everything the CRM screens share (clients, call log, tasks, deals, payments,
 * Final Step list, pipeline snapshots) and records today's pipeline snapshot once a day.
 * Returns the data, its setters (for optimistic updates) and the fetchers (for reloads).
 */
// Safety net for paginated loads: keep the first copy of each row id.
function dedupeById(rows) {
  const seen = new Set()
  return rows.filter(r => (seen.has(r.id) ? false : (seen.add(r.id), true)))
}

export function useCrmData() {
  const [clients, setClients] = useState([])
  const [contactLogs, setContactLogs] = useState([])
  const [tasks, setTasks] = useState([])
  const [pipelineSnapshots, setPipelineSnapshots] = useState([])
  const [deals, setDeals] = useState([])
  const [payments, setPayments] = useState([])
  const [finalStepIds, setFinalStepIds] = useState([]) // client_ids manually flagged Final Step
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchClients(() => cancelled)
    fetchContactLogs(() => cancelled)
    fetchTasks(() => cancelled)
    fetchPipelineSnapshots(() => cancelled)
    fetchFinalStepIds(() => cancelled)
    fetchDeals(() => cancelled)
    fetchPayments(() => cancelled)
    return () => { cancelled = true }
  }, [])

  async function fetchPipelineSnapshots(isCancelled = () => false) {
    if (isCancelled()) return
    const { data, error } = await supabase
      .from('pipeline_snapshots').select('*')
      .order('snapshot_date', { ascending: true })
    if (isCancelled()) return
    if (!error && data) setPipelineSnapshots(data)
  }

  // Pipeline points snapshot — once per day, the first time the app loads
  // that day, record today's pipeline reserve (Contacted + Proposal points)
  // and any win-driven depletion. This can only build forward from today;
  // there's no reliable stage-history to reconstruct past days honestly,
  // so we don't fake one — the chart simply starts now and stays accurate.
  useEffect(() => {
    if (loading || clients.length === 0) return
    recordPipelineSnapshotIfNeeded()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, clients.length])

  async function recordPipelineSnapshotIfNeeded() {
    const today = todayStr()
    const { data: existing } = await supabase
      .from('pipeline_snapshots').select('snapshot_date').eq('snapshot_date', today).maybeSingle()
    if (existing) return // already recorded today — append-only, never overwritten

    const CONTACTED_WEIGHT = 1
    const WIN_DEDUCTION = 24
    const PROPOSAL_EXPIRY_DAYS = 30

    const contactedCount = clients.filter(c => c.stage === 'contacted').length

    // Only count proposals sent within the last 30 days — expired ones are
    // unlikely to convert and inflate the reserve gauge misleadingly.
    // Falls back to updated_at for proposals without a proposal_sent_at date.
    const proposalCount = clients.filter(c => {
      if (c.stage !== 'proposal') return false
      const sentAt = c.proposal_sent_at || c.updated_at
      if (!sentAt) return true // no date info, include it
      const daysSinceSent = (Date.now() - new Date(sentAt).getTime()) / (1000 * 60 * 60 * 24)
      return daysSinceSent <= PROPOSAL_EXPIRY_DAYS
    }).length

    const wonToday = clients.filter(c => c.won_at && c.won_at.slice(0, 10) === today)
    const winPointsRemoved = wonToday.length * WIN_DEDUCTION
    const points = Math.max(0, contactedCount * CONTACTED_WEIGHT + proposalCount * 7 - winPointsRemoved)

    const { data: inserted, error } = await supabase.from('pipeline_snapshots').insert({
      snapshot_date: today,
      contacted_count: contactedCount,
      proposal_count: proposalCount,
      points,
      wins_today: wonToday.length,
      win_points_removed: winPointsRemoved,
    }).select().single()
    if (!error && inserted) setPipelineSnapshots(prev => [...prev, inserted])
  }

  async function fetchClients(isCancelled = () => false) {
    setLoading(true)
    setError(null)
    let allClients = []
    let from = 0
    const batchSize = 1000
    while (true) {
      if (isCancelled()) return
      const { data, error } = await supabase
        .from('clients').select('*')
        .order('created_at', { ascending: false })
        .order('id', { ascending: true }) // tie-breaker: bulk imports share one created_at, and without it pages overlap (duplicate cards, missing leads)
        .range(from, from + batchSize - 1)
      if (isCancelled()) return
      if (error) { setError(error.message); break }
      if (!data || data.length === 0) break
      allClients = [...allClients, ...data]
      if (data.length < batchSize) break
      from += batchSize
    }
    setClients(dedupeById(allClients))
    setLoading(false)
  }

  // Paginated contact log fetch — fetches all logs in 500-row batches
  // so the dashboard activity chart and history panel don't silently truncate.
  async function fetchContactLogs(isCancelled = () => false) {
    let allLogs = []
    let from = 0
    const batchSize = 500
    while (true) {
      if (isCancelled()) return
      const { data, error } = await supabase
        .from('contact_log').select('*')
        .order('contacted_at', { ascending: false })
        .order('id', { ascending: true }) // tie-breaker so pages never overlap
        .range(from, from + batchSize - 1)
      if (isCancelled()) return
      if (error) break
      if (!data || data.length === 0) break
      allLogs = [...allLogs, ...data]
      if (data.length < batchSize) break
      from += batchSize
    }
    setContactLogs(dedupeById(allLogs))
  }

  async function fetchTasks(isCancelled = () => false) {
    if (isCancelled()) return
    const { data, error } = await supabase
      .from('tasks').select('*')
      .order('due_date', { ascending: true })
    if (isCancelled()) return
    if (error) { setError(`Failed to load tasks: ${error.message}`); return }
    setTasks(data || [])
  }

  async function fetchFinalStepIds(isCancelled = () => false) {
    if (isCancelled()) return
    const { data, error } = await supabase.from('final_step_clients').select('client_id')
    if (isCancelled()) return
    if (error) { setError(`Failed to load Final Step list: ${error.message}`); return }
    setFinalStepIds((data || []).map(r => r.client_id))
  }

  async function fetchDeals(isCancelled = () => false) {
    if (isCancelled()) return
    const { data, error } = await supabase.from('deals').select('*').order('created_at', { ascending: false })
    if (isCancelled()) return
    if (!error && data) setDeals(data)
  }

  async function fetchPayments(isCancelled = () => false) {
    if (isCancelled()) return
    const { data, error } = await supabase.from('payments').select('*').order('created_at', { ascending: false })
    if (isCancelled()) return
    if (!error && data) setPayments(data)
  }

  return {
    clients, setClients, contactLogs, setContactLogs, tasks, setTasks,
    pipelineSnapshots, deals, setDeals, payments, setPayments,
    finalStepIds, setFinalStepIds, loading, error, setError,
    fetchClients, fetchContactLogs, fetchTasks, fetchFinalStepIds, fetchDeals, fetchPayments,
  }
}
