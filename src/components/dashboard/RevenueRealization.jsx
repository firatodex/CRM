import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart } from 'recharts'
import { formatCurrency, todayStr } from '../../utils'
import { addMonths } from '../../utils/paymentMath'
import { revenueForMonth } from '../../utils/revenue'

// ════════════════════════════════════════════════════════════════════════════════════════
// SECTION: REVENUE REALIZATION (6-MONTH HISTORY)
// ════════════════════════════════════════════════════════════════════════════════════════
export function RevenueRealization({ deals, payments }) {
  const thisMonthStart = todayStr().slice(0, 7) + '-01'
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const key = addMonths(thisMonthStart, i - 5).slice(0, 7)
    const [y, m] = key.split('-').map(Number)
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { year: '2-digit', month: 'short' })
    return { label, ...revenueForMonth(deals, payments, key) }
  })

  const data = monthly.map(m => ({
    month: m.label,
    revenue: Math.round(m.total / 1000), // in thousands for readability
    dealCount: m.newDeals.length,
    avgDeal: m.oneTimeDeals.length ? Math.round(m.oneTimeValue / m.oneTimeDeals.length) : 0,
  }))

  const totalRevenue = monthly.reduce((s, m) => s + m.total, 0)
  const avgMonthly = Math.round(totalRevenue / monthly.length)
  const latest = monthly[monthly.length - 1]
  const prev = monthly[monthly.length - 2]
  const latestMonth = { ...data[data.length - 1], revenue: latest.total / 1000 }
  const prevMonth = prev ? { ...data[data.length - 2], revenue: prev.total / 1000 } : null
  const monthOverMonthChange = prev && prev.total > 0
    ? Math.round(((latest.total - prev.total) / prev.total) * 100)
    : 0

  return (
    <div className="dash-card">
      <div className="dash-card-title">Revenue Realization — Business Scaling</div>
      <div className="dash-card-sub">
        6-month revenue trend (navy) vs deal volume (blue) — is the business actually growing?
      </div>

      {data.length === 0 ? (
        <div className="empty-col">No deals yet</div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} tickLine={false} />
              <YAxis yAxisId="revenue" tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} tickLine={false} label={{ value: '₹K', angle: -90, position: 'insideLeft', offset: 14, fontSize: 12, fill: 'var(--text-light)' }} />
              <YAxis yAxisId="deals" orientation="right" tick={{ fontSize: 11.5, fill: 'var(--chart-second)' }} label={{ value: 'Deals', angle: 90, position: 'insideRight', offset: 14, fontSize: 12, fill: 'var(--chart-second)' }} />
              <Tooltip
                contentStyle={{ fontSize: 12.5, borderRadius: 8, border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)' }}
                formatter={(v, name) => {
                  if (name === 'revenue') return [formatCurrency(v * 1000), 'Revenue']
                  if (name === 'dealCount') return [v, 'Deals won']
                  if (name === 'avgDeal') return [formatCurrency(v), 'Avg deal size']
                  return [v, name]
                }}
              />
              {/* Revenue line — navy, left axis */}
              <Line isAnimationActive={false} 
                yAxisId="revenue"
                type="monotone" 
                dataKey="revenue" 
                stroke="var(--chart-main)" 
                strokeWidth={2.5} 
                dot={{ fill: 'var(--chart-main)', r: 4 }}
                name="revenue"
              />
              {/* Deal count line — blue, right axis */}
              <Line isAnimationActive={false} 
                yAxisId="deals"
                type="monotone" 
                dataKey="dealCount" 
                stroke="var(--chart-second)" 
                strokeWidth={2} 
                dot={{ fill: 'var(--chart-second)', r: 4 }}
                name="dealCount"
                strokeDasharray="4 2"
              />
            </ComposedChart>
          </ResponsiveContainer>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginTop: 16 }}>
            <div style={{ textAlign: 'left' }}>
              <div className="stat-value">
                {formatCurrency(totalRevenue)}
              </div>
              <div className="stat-label">6-month total</div>
            </div>
            <div style={{ textAlign: 'left' }}>
              <div className="stat-value">
                {formatCurrency(avgMonthly)}
              </div>
              <div className="stat-label">monthly average</div>
            </div>
            <div style={{ textAlign: 'left' }}>
              <div className="stat-value" style={{ color: latestMonth.revenue > (prevMonth?.revenue || 0) ? 'var(--success)' : 'var(--error)' }}>
                {latestMonth.revenue > 0 ? formatCurrency(latestMonth.revenue * 1000) : '—'}
              </div>
              <div className="stat-label">latest month</div>
            </div>
            {prevMonth && (
              <div style={{ textAlign: 'left' }}>
                <div className="stat-value" style={{ color: monthOverMonthChange > 0 ? 'var(--success)' : monthOverMonthChange < 0 ? 'var(--error)' : 'var(--text-dark)' }}>
                  {monthOverMonthChange > 0 ? '+' : ''}{monthOverMonthChange}%
                </div>
                <div className="stat-label">month-over-month</div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div style={{ width: 16, height: 3, background: 'var(--chart-main)', borderRadius: 1 }} />
              Monthly revenue (one-time: full deal price · recurring: money received)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div style={{ width: 16, height: 2, background: 'var(--chart-second)', borderRadius: 1 }} />
              Deal count (right axis)
            </div>
          </div>
        </>
      )}
    </div>
  )
}
