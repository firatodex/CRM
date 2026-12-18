import { todayStr } from '../../utils'

// ════════════════════════════════════════════════════════════════════════════════════════
// SECTION: BOTTLENECK ANALYSIS
// ════════════════════════════════════════════════════════════════════════════════════════
export function BottleneckAnalysis({ clients, contactLogs }) {
  const stages = {
    lead: clients.filter(c => c.stage === 'lead').length,
    contacted: clients.filter(c => c.stage === 'contacted').length,
    proposal: clients.filter(c => c.stage === 'proposal').length,
    active: clients.filter(c => c.stage === 'active').length,
  }

  // Calculate conversion rates
  const leadToContact = stages.lead > 0 ? ((stages.contacted / stages.lead) * 100).toFixed(0) : '—'
  const contactToProposal = stages.contacted > 0 ? ((stages.proposal / stages.contacted) * 100).toFixed(0) : '—'
  const proposalToWon = stages.proposal > 0 ? ((stages.active / stages.proposal) * 100).toFixed(0) : '—'

  // Find bottleneck
  let bottleneck = null
  if (stages.contacted === 0 && stages.lead > 5) {
    bottleneck = '⚠️ Too many unworked leads — increase contact activity'
  } else if (stages.proposal > 0 && stages.active === 0 && stages.proposal > stages.contacted) {
    bottleneck = '⚠️ Proposals stuck — follow-up cadence weak or offer not compelling'
  } else if (stages.contacted > stages.proposal * 2 && stages.proposal > 0) {
    bottleneck = '⚠️ Leads not converting to proposals — discovery or demo gap'
  }

  // Overdue follow-ups
  const today = todayStr()
  const overdue = clients.filter(c => 
    !['active', 'dead'].includes(c.stage) && 
    c.next_action_due && 
    c.next_action_due < today
  ).length

  if (overdue > 5) {
    bottleneck = `⚠️ ${overdue} overdue follow-ups — execution issue`
  }

  const funnel = [
    { stage: 'Lead', count: stages.lead },
    { stage: 'Contacted', count: stages.contacted },
    { stage: 'Proposal', count: stages.proposal },
    { stage: 'Won', count: stages.active },
  ]

  return (
    <div className="dash-card">
      <div className="dash-card-title">Sales Funnel & Bottleneck Analysis</div>
      <div className="dash-card-sub">
        Where is the pipeline leaking? Where are conversions stalling?
      </div>

      <div className="dash-split">
        {/* Funnel */}
        <div>
          {funnel.map((item, idx) => {
            const maxCount = Math.max(...funnel.map(f => f.count))
            const width = maxCount > 0 ? (item.count / maxCount) * 100 : 0
            return (
              <div key={item.stage} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{item.stage}</div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{item.count}</div>
                </div>
                <div style={{
                  height: 18,
                  background: 'var(--bg-light)',
                  borderRadius: 6,
                  overflow: 'hidden',
                }}>
                  <div style={{
                    height: '100%',
                    width: `${width}%`,
                    background: idx === 3 ? 'var(--success)' : 'var(--chart-main)',
                    transition: 'width 0.3s',
                  }} />
                </div>
                {idx < 3 && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    → {funnel[idx + 1].count} converted ({((funnel[idx + 1].count / item.count) * 100).toFixed(0)}%)
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Conversion Rates */}
        <div>
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{
              background: 'var(--bg-light)',
              borderRadius: 8,
              padding: '12px',
            }}>
              <div className="stat-label">Lead → Contacted</div>
              <div className="stat-value">{leadToContact}%</div>
            </div>
            <div style={{
              background: 'var(--bg-light)',
              borderRadius: 8,
              padding: '12px',
            }}>
              <div className="stat-label">Contacted → Proposal</div>
              <div className="stat-value">{contactToProposal}%</div>
            </div>
            <div style={{
              background: 'var(--bg-light)',
              borderRadius: 8,
              padding: '12px',
            }}>
              <div className="stat-label">Proposal → Won</div>
              <div className="stat-value" style={{ color: proposalToWon > 20 ? 'var(--success)' : 'var(--text-dark)' }}>{proposalToWon}%</div>
            </div>
          </div>
        </div>
      </div>

      {bottleneck && (
        <div className="dash-warning">
          {bottleneck}
        </div>
      )}
    </div>
  )
}
