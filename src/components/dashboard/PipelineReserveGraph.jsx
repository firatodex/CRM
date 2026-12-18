import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Scatter } from 'recharts'
import { useMemo } from 'react'
import { todayStr } from '../../utils'

// ════════════════════════════════════════════════════════════════════════════════════════
// SECTION: PIPELINE RESERVE GRAPH (CORE GRAPH — PRESERVED)
// ════════════════════════════════════════════════════════════════════════════════════════
export function PipelineReserveGraph({ clients, pipelineSnapshots }) {
  const today = todayStr()
  
  const PROPOSAL_EXPIRY_DAYS = 30
  const WIN_DEDUCTION = 24

  const pipelinePointsData = useMemo(() => {
    // Deals won per day, straight from the clients' won dates (the one source of truth)
    const wonByDate = {}
    clients.forEach(c => {
      if (!c.won_at) return
      const d = c.won_at.slice(0, 10)
      ;(wonByDate[d] = wonByDate[d] || []).push(c.name)
    })

    const snaps = {}
    pipelineSnapshots.forEach(s => { if (s.snapshot_date !== today) snaps[s.snapshot_date] = s })

    // Today: live calculation
    const liveContactedCount = clients.filter(c => c.stage === 'contacted').length
    const liveProposalCount = clients.filter(c => {
      if (c.stage !== 'proposal') return false
      const sentAt = c.proposal_sent_at || c.updated_at
      if (!sentAt) return true
      const daysSinceSent = (Date.now() - new Date(sentAt).getTime()) / (1000 * 60 * 60 * 24)
      return daysSinceSent <= PROPOSAL_EXPIRY_DAYS
    }).length
    const wonTodayPoints = (wonByDate[today] || []).length * WIN_DEDUCTION

    // One point per calendar day, so dots sit on their real dates. Days without a
    // snapshot carry the previous day's reserve forward.
    const dates = Object.keys(snaps).sort()
    if (!dates.length) dates.push(today)
    const out = []
    let last = null
    for (let d = new Date(dates[0] + 'T00:00:00'); ; d.setDate(d.getDate() + 1)) {
      const key = d.toLocaleDateString('en-CA')
      if (key > today) break
      const snap = snaps[key]
      if (snap) last = { reserve: snap.points, proposals: snap.proposal_count }
      const isToday = key === today
      const point = isToday
        ? { reserve: Math.max(0, liveContactedCount + liveProposalCount * 7 - wonTodayPoints), proposals: liveProposalCount }
        : last || { reserve: null, proposals: null }
      const names = wonByDate[key] || []
      out.push({
        date: key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        ...point,
        wins: names.length ? names.length : null,
        winDot: names.length ? 0 : null,
        winNames: names,
      })
    }
    return out
  }, [pipelineSnapshots, clients, today])

  const currentPoints = pipelinePointsData.length > 0
    ? pipelinePointsData[pipelinePointsData.length - 1].reserve
    : null
  const currentProposals = pipelinePointsData.length > 0
    ? pipelinePointsData[pipelinePointsData.length - 1].proposals
    : null

  const activeDeals = clients.filter(c => c.stage === 'active')
  const monthlyRevenue = activeDeals.reduce((s, c) => s + Number(c.potential_revenue || 0), 0)
  const reserveCoverage = monthlyRevenue > 0 ? (currentPoints / monthlyRevenue).toFixed(1) : '—'
  const reservePerProposal = currentProposals > 0 ? Math.round(currentPoints / currentProposals) : 0

  return (
    <div className="dash-card">
      <div className="dash-card-title">Pipeline Reserve — Deal Machine Health</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
        Reserve (contacted + recent proposals, weighted) shows future revenue. Green dots = deals won = reserve released.
      </div>

      {pipelinePointsData.length === 0 ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
          No pipeline data yet
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={pipelinePointsData} margin={{ top: 20, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
              <XAxis 
                dataKey="label" 
                tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} 
                interval={Math.max(0, Math.ceil(pipelinePointsData.length / 8) - 1)}
              />
              <YAxis yAxisId="reserve" tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
              <YAxis yAxisId="proposals" orientation="right" tick={{ fontSize: 11.5, fill: 'var(--chart-second)' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--border-light)' }}
                formatter={(v, name, item) => {
                  if (name === 'wins') { const n = item?.payload?.wins || 0; return [item?.payload?.winNames?.join(', '), n > 1 ? `${n} deals won` : 'Deal won'] }
                  if (name === 'reserve') return [v, 'Reserve points']
                  if (name === 'proposals') return [v, 'Active proposals']
                  if (name === 'wins') return [v, v > 1 ? 'Deals won' : 'Deal won']
                  return [v, name]
                }}
              />
              <Line isAnimationActive={false} yAxisId="reserve" type="monotone" dataKey="reserve" stroke="var(--primary)" strokeWidth={2.5} dot={false} name="reserve" />
              <Line isAnimationActive={false} yAxisId="proposals" type="monotone" dataKey="proposals" stroke="var(--chart-second)" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="proposals" />
              <Scatter
                yAxisId="reserve"
                dataKey="winDot"
                fill="var(--success)"
                name="wins"
                shape={(props) => {
                  const { cx, cy, payload } = props
                  if (!payload?.wins) return null
                  return (
                    <g>
                      <circle cx={cx} cy={cy} r={5} fill="var(--success)" />
                      {payload.wins > 1 && (
                        <text x={cx} y={cy - 9} textAnchor="middle" fontSize={10} fontWeight={700} fill="var(--success)" pointerEvents="none">
                          {payload.wins}
                        </text>
                      )}
                    </g>
                  )
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div style={{ width: 16, height: 2.5, background: 'var(--primary)', borderRadius: 1 }} />
              Reserve (contacted + recent proposals)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div style={{ width: 16, height: 1.5, background: 'var(--chart-second)', borderRadius: 1 }} />
              Active proposals (right axis)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} />
              Deal won
            </div>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: 16 }}>
              {currentPoints !== null && (
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)', lineHeight: 1 }}>{currentPoints}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>reserve pts</div>
                </div>
              )}
              {currentProposals !== null && (
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--chart-second)', lineHeight: 1 }}>{currentProposals}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>proposals</div>
                </div>
              )}
            </div>
          </div>

          <div style={{ marginTop: 16, padding: '12px', background: 'var(--bg-light)', borderRadius: 8, fontSize: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Pipeline Coverage</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Reserve vs Monthly</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)' }}>
                  {reserveCoverage}×
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Pts per Proposal</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)' }}>
                  {reservePerProposal}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
