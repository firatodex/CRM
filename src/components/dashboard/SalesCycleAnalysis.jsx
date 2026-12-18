import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

// ════════════════════════════════════════════════════════════════════════════════════════
// SECTION: SALES CYCLE / EFFICIENCY (MONTHLY TREND)
// ════════════════════════════════════════════════════════════════════════════════════════
export function SalesCycleAnalysis({ clients, contactLogs }) {
  const active = clients.filter(c => c.stage === 'active' && c.won_at)

  const cycles = active
    .map(c => {
      const clientLogs = contactLogs.filter(l => l.client_id === c.id)
      if (clientLogs.length === 0) return null
      const firstContact = clientLogs.reduce((min, l) =>
        new Date(l.contacted_at) < new Date(min.contacted_at) ? l : min
      )
      const daysToClose = Math.round(
        (new Date(c.won_at) - new Date(firstContact.contacted_at)) / 86400000
      )
      return {
        daysToClose: Math.max(0, daysToClose),
        wonDate: c.won_at,
      }
    })
    .filter(v => v !== null)

  // Group by month for trend
  const monthlyData = {}
  const now = new Date()
  
  // Generate last 6 months
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const monthKey = d.toLocaleDateString('en-IN', { year: '2-digit', month: 'short' })
    monthlyData[monthKey] = { total: 0, count: 0, min: Infinity, max: 0 }
  }

  cycles.forEach(c => {
    if (!c.wonDate) return
    const datePart = c.wonDate.split('T')[0]  // "2026-08-12"
    const [year, month] = datePart.split('-').map(Number)
    const dateForDisplay = new Date(year, month - 1, 1)
    const monthKey = dateForDisplay.toLocaleDateString('en-IN', { year: '2-digit', month: 'short' })
    if (monthlyData[monthKey]) {
      monthlyData[monthKey].total += c.daysToClose
      monthlyData[monthKey].count += 1
      monthlyData[monthKey].min = Math.min(monthlyData[monthKey].min, c.daysToClose)
      monthlyData[monthKey].max = Math.max(monthlyData[monthKey].max, c.daysToClose)
    }
  })

  const trendData = Object.entries(monthlyData)
    .map(([month, data]) => ({
      month,
      avgDays: data.count > 0 ? Math.round(data.total / data.count) : 0,
      count: data.count,
      min: data.min === Infinity ? 0 : data.min,
      max: data.max,
    }))

  const allCycles = cycles.length
  const currentAvg = cycles.length > 0 
    ? Math.round(cycles.reduce((a, b) => a + b.daysToClose, 0) / cycles.length)
    : 0
  const currentMedian = cycles.length > 0
    ? cycles.sort((a, b) => a.daysToClose - b.daysToClose)[Math.floor(cycles.length / 2)].daysToClose
    : 0

  return (
    <div className="dash-card">
      <div className="dash-card-title">Sales Cycle — First Contact to Close</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
        Historical trend: is your sales cycle improving? Lower = faster closing.
      </div>

      {trendData.filter(d => d.count > 0).length === 0 ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
          No won deals yet to analyze
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trendData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
              <XAxis dataKey="month" tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--border-light)' }}
                formatter={(v, name) => {
                  if (name === 'avgDays') return [v + ' days', 'Average']
                  if (name === 'count') return [v, 'Deals won']
                  return [v, name]
                }}
              />
              <Line isAnimationActive={false} 
                type="monotone" 
                dataKey="avgDays" 
                stroke="var(--primary)" 
                strokeWidth={2.5} 
                dot={{ fill: 'var(--primary)', r: 5 }}
                activeDot={{ r: 7 }}
                name="avgDays"
              />
            </LineChart>
          </ResponsiveContainer>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginTop: 16 }}>
            <div style={{
              background: 'var(--bg-light)',
              borderRadius: 8,
              padding: '12px',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>
                {currentAvg}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Average days (all-time)
              </div>
            </div>
            <div style={{
              background: 'var(--bg-light)',
              borderRadius: 8,
              padding: '12px',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--warning)' }}>
                {currentMedian}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Median days (typical deal)
              </div>
            </div>
            <div style={{
              background: 'var(--bg-light)',
              borderRadius: 8,
              padding: '12px',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-dark)' }}>
                {allCycles}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Deals analyzed
              </div>
            </div>
          </div>

          {allCycles < 5 && (
            <div style={{ marginTop: 12, padding: '12px', background: 'var(--warning-bg)', borderRadius: 8, fontSize: 12, color: 'var(--warning)' }}>
              ⚠️ Small sample size ({allCycles} deals) — trend may not be reliable
            </div>
          )}
        </>
      )}
    </div>
  )
}
