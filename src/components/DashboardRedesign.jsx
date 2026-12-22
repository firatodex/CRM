import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { BusinessScoreboard } from './dashboard/BusinessScoreboard'
import { RevenueRealization } from './dashboard/RevenueRealization'
import { PipelineReserveGraph } from './dashboard/PipelineReserveGraph'
import { ContactActivityGraph } from './dashboard/ContactActivityGraph'
import { SalesCycleAnalysis } from './dashboard/SalesCycleAnalysis'
import { PipelineAge } from './dashboard/PipelineAge'
import { BottleneckAnalysis } from './dashboard/BottleneckAnalysis'
import { GstCompliance } from './dashboard/GstCompliance'

// ════════════════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD COMPONENT
// ════════════════════════════════════════════════════════════════════════════════════════
export default function DashboardRedesign({ clients = [], contactLogs = [], deals = [], payments = [], pipelineSnapshots = [] }) {
  const [gstPaid, setGstPaid] = useState([])
  useEffect(() => {
    supabase.from('gst_payments').select('*').order('period', { ascending: false })
      .then(({ data, error }) => { if (!error && data) setGstPaid(data) })
  }, [])

  const isLoading = clients.length === 0 && contactLogs.length === 0

  if (isLoading) {
    return (
      <div className="loading">
        <div className="loading-spinner" />Loading dashboard…
      </div>
    )
  }

  return (
    <div className="dashboard-page">
      {/* Section 1: Business Scoreboard */}
      <BusinessScoreboard clients={clients} deals={deals} payments={payments} gstPaid={gstPaid} />

      {/* GST filings and payments: on time, pending, overdue */}
      <GstCompliance />

      {/* Section 2: THE THREE CORE GRAPHS */}
      {/* Graph 1: Contact Activity */}
      <ContactActivityGraph contactLogs={contactLogs} />

      {/* Section 3: Revenue Realization */}
      <RevenueRealization deals={deals} payments={payments} />

      {/* Graph 2: Pipeline Reserve (THE MOST IMPORTANT) */}
      <PipelineReserveGraph clients={clients} pipelineSnapshots={pipelineSnapshots} />

      {/* Graph 3: Sales Cycle */}
      <SalesCycleAnalysis clients={clients} contactLogs={contactLogs} />

      {/* Section 4: Sales Funnel & Bottleneck Analysis */}
      <div className="dash-two">
        <BottleneckAnalysis clients={clients} contactLogs={contactLogs} />
        <PipelineAge clients={clients} />
      </div>
    </div>
  )
}
