import { formatCurrency, todayStr } from '../../utils'
import { addMonths } from '../../utils/paymentMath'
import { revenueForMonth } from '../../utils/revenue'
import { MetricCard } from './shared'

// GST registration (GSTIN 24CNIPD2882E1Z7) was approved on 8 Aug 2026; no GST was owed before that
export const GST_REGISTERED_FROM = '2026-08'

export const GST_QUARTERLY_MONTHS = new Set(['2026-10', '2026-11', '2026-12'])

export function BusinessScoreboard({ clients, deals, payments, gstPaid = [] }) {
  // Month keys 'YYYY-MM' in local (IST) time; stored timestamps are compared by their date part
  const thisMonth = todayStr().slice(0, 7)
  const lastMonth = addMonths(thisMonth + '-01', -1).slice(0, 7)
  const monthOf = value => (value ? String(value).split('T')[0].slice(0, 7) : '')
  const sum = (rows, field) => rows.reduce((s, r) => s + (Number(r[field]) || 0), 0)
  const pctChange = (now, before) => Math.round(((now - before) / before) * 100)
  const monthName = key => {
    const [y, m] = key.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' })
  }
  // GST split of a payment (DB stores gst_amount; fall back to calculating from gst_rate)
  const gstOf = p => p.gst_amount != null
    ? Number(p.gst_amount) || 0
    : ((Number(p.amount) || 0) * (Number(p.gst_rate) || 0)) / (100 + (Number(p.gst_rate) || 0))

  const active = clients.filter(c => c.stage === 'active')
  const dead = clients.filter(c => c.stage === 'dead')

  const revThis = revenueForMonth(deals, payments, thisMonth)
  const revLast = revenueForMonth(deals, payments, lastMonth)

  // Cash actually received, split into GST and what is yours
  const paidIn = month => payments.filter(p => p.paid && Number(p.amount) > 0 && monthOf(p.paid_at) === month)
  const cashRows = paidIn(thisMonth)
  const cashGross = sum(cashRows, 'amount')
  const cashGst = cashRows.reduce((s, p) => s + gstOf(p), 0)
  const gstLastMonth = paidIn(lastMonth).reduce((s, p) => s + gstOf(p), 0)
  // When GST for a month must be paid. Monthly filer: 20th of the next month.
  // Oct–Dec 2026 is under the quarterly scheme (QRMP): Oct and Nov are paid by the
  // 25th of the next month, and December with the quarterly return by 22 Jan.
  const gstDueDate = month => {
    const [y, m] = month.split('-').map(Number)
    if (GST_QUARTERLY_MONTHS.has(month)) return m % 3 === 0 ? new Date(y, m, 22) : new Date(y, m, 25)
    return new Date(y, m, 20)
  }
  const fmtDue = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const gstDue = fmtDue(gstDueDate(lastMonth))
  const lastMonthPaid = gstPaid.find(g => g.period === lastMonth)
  const lastMonthGstOpen = !lastMonthPaid && gstLastMonth >= 1
  const gstOverdue = lastMonthGstOpen && todayStr() > gstDueDate(lastMonth).toLocaleDateString('en-CA')

  // GST paid to the government: latest payment, total, and earlier months with GST not yet marked paid
  const latestGstPaid = gstPaid.reduce((a, g) => (!a || g.period > a.period ? g : a), null)
  const totalGstPaid = sum(gstPaid, 'amount')
  const paidPeriods = new Set(gstPaid.map(g => g.period))
  const unpaidMonths = [...new Set(payments
    .filter(p => p.paid && gstOf(p) >= 1)
    .map(p => monthOf(p.paid_at)))]
    .filter(m => m && m >= GST_REGISTERED_FROM && m < lastMonth && !paidPeriods.has(m))
    .sort()

  const pendingPayments = payments.filter(p => !p.paid && Number(p.amount) > 0)
  const pendingTotal = sum(pendingPayments, 'amount')
  const today = todayStr()
  const overdueCount = pendingPayments.filter(p => p.due_date && p.due_date < today).length

  const wonThisMonth = active.filter(c => monthOf(c.won_at) === thisMonth).length
  const wonLastMonth = active.filter(c => monthOf(c.won_at) === lastMonth).length

  const avgDeal = revThis.oneTimeDeals.length ? revThis.oneTimeValue / revThis.oneTimeDeals.length : 0
  const avgDealLast = revLast.oneTimeDeals.length ? revLast.oneTimeValue / revLast.oneTimeDeals.length : 0

  const closedCount = active.length + dead.length
  const winRate = closedCount > 0 ? Math.round((active.length / closedCount) * 100) : null

  // Pipeline reserve is a points score, not rupees: 1 per contacted lead, 7 per proposal sent in the last 30 days
  const contacted = clients.filter(c => c.stage === 'contacted').length
  const proposals = clients.filter(c => c.stage === 'proposal')
  const cutoff = (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d })()
  const freshProposals = proposals.filter(c => {
    if (!c.proposal_sent_at) return false
    const [y, m, d] = String(c.proposal_sent_at).split('T')[0].split('-').map(Number)
    return new Date(y, m - 1, d) >= cutoff
  }).length
  const reservePoints = contacted + freshProposals * 7
  const proposalValue = sum(proposals, 'potential_revenue')

  return (
    <div className="dash-card">
      <div className="dash-card-title" style={{ marginBottom: 16 }}>Business Scoreboard</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
        <MetricCard
          label="Revenue This Month"
          value={formatCurrency(revThis.total)}
          comparison={revLast.total > 0
            ? `${pctChange(revThis.total, revLast.total)}% vs ${monthName(lastMonth)} (${formatCurrency(revLast.total)})`
            : `nothing in ${monthName(lastMonth)}`}
          trend={revThis.total >= revLast.total ? 'up' : 'down'}
          borderColor="var(--primary)"
        />
        <MetricCard
          label="Cash Collected"
          value={formatCurrency(cashGross - cashGst)}
          comparison={cashGst > 0
            ? `yours, after ${formatCurrency(cashGst)} GST (${formatCurrency(cashGross)} received)`
            : `yours, ${cashRows.length} payment${cashRows.length === 1 ? '' : 's'}`}
          color="var(--success)"
          borderColor="var(--success)"
        />
        <MetricCard
          label="Pending Collection"
          value={formatCurrency(pendingTotal)}
          comparison={pendingPayments.length > 0
            ? `${pendingPayments.length} unpaid${overdueCount ? ` · ${overdueCount} overdue` : ''}`
            : 'All paid'}
          color={pendingTotal > 0 ? 'var(--warning)' : 'var(--success)'}
          borderColor="var(--warning)"
        />
        {lastMonthGstOpen ? (
          <MetricCard
            label={`GST to pay · ${monthName(lastMonth)}`}
            value={formatCurrency(gstLastMonth)}
            comparison={gstOverdue
              ? `overdue since ${gstDue} · mark it paid below once filed`
              : `due ${gstDue} · mark it paid below once filed`}
            color={gstOverdue ? 'var(--error)' : 'var(--warning)'}
            borderColor={gstOverdue ? 'var(--error)' : 'var(--warning)'}
          />
        ) : (
          <MetricCard
            label={`GST to pay · ${monthName(thisMonth)}`}
            value={formatCurrency(cashGst)}
            comparison={lastMonthPaid
              ? `collected so far, due ${fmtDue(gstDueDate(thisMonth))} · ${monthName(lastMonth)} paid ✓`
              : `collected so far · keep aside, due ${fmtDue(gstDueDate(thisMonth))}`}
            color="var(--warning)"
            borderColor="var(--warning)"
          />
        )}
        <MetricCard
          label="Deals Won This Month"
          value={wonThisMonth}
          comparison={`${wonLastMonth} in ${monthName(lastMonth)}`}
          trend={wonThisMonth >= wonLastMonth ? 'up' : 'down'}
          borderColor="var(--primary)"
        />
        <MetricCard
          label="Average Deal Value"
          value={formatCurrency(avgDeal)}
          comparison={avgDealLast > 0 ? `${formatCurrency(avgDealLast)} in ${monthName(lastMonth)}` : `nothing in ${monthName(lastMonth)}`}
          color="var(--primary)"
          borderColor="var(--primary)"
        />
        <MetricCard
          label="Win Rate"
          value={winRate === null ? '—' : `${winRate}%`}
          comparison={`${active.length} won, ${dead.length} lost`}
          color={winRate > 30 ? 'var(--success)' : winRate > 10 ? 'var(--primary)' : 'var(--error)'}
          borderColor="var(--chart-second)"
        />
        <MetricCard
          label="Pipeline Reserve"
          value={`${reservePoints} pts`}
          comparison={`${contacted} contacted + ${freshProposals} fresh proposals × 7`}
          color="var(--primary)"
          borderColor="var(--primary)"
        />
        <MetricCard
          label="Active Proposals"
          value={proposals.length}
          comparison={proposalValue > 0 ? `${formatCurrency(proposalValue)} potential` : 'no value entered'}
          color="var(--primary)"
          borderColor="var(--chart-second)"
        />
        <MetricCard
          label="GST Paid"
          value={latestGstPaid ? formatCurrency(latestGstPaid.amount) : '—'}
          comparison={latestGstPaid
            ? `${monthName(latestGstPaid.period)} · paid ${new Date(latestGstPaid.paid_at + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${formatCurrency(totalGstPaid)} total`
              + (unpaidMonths.length ? ` · not recorded: ${unpaidMonths.map(monthName).join(', ')}` : '')
            : 'none recorded yet'}
          color="var(--text-dark)"
          borderColor="var(--warning)"
        />
      </div>
    </div>
  )
}
