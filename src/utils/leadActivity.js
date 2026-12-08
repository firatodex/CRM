// PM Surya Ghar activity for leads in the "Lead" column: installs added last month.
// Loaded once per app start (portal snapshots change about monthly).
import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

/** { [clientId]: { added: number|null, total: number } } — leads with no portal match are absent. */
export function useLeadActivity() {
  const [map, setMap] = useState({})
  useEffect(() => {
    let alive = true
    supabase.rpc('lead_activity').then(({ data, error }) => {
      if (!alive || error || !data) return
      const m = {}
      data.forEach(r => { m[r.client_id] = { added: r.installs_added, total: r.total_installs } })
      setMap(m)
    })
    return () => { alive = false }
  }, [])
  return map
}

/** Busiest first: most installs added last month on top; leads with no figure keep their order at the bottom. */
export function sortByActivity(clients, activity) {
  const score = c => {
    const a = activity?.[c.id]?.added
    return a == null ? -Infinity : a
  }
  return clients
    .map((c, i) => [c, i])
    .sort((x, y) => (score(y[0]) - score(x[0])) || (x[1] - y[1]))
    .map(([c]) => c)
}
