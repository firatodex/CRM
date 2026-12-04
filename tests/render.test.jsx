// @vitest-environment jsdom
// Smoke test: every main screen renders with realistic sample data without crashing.
// It does not click anything; it catches broken imports, missing variables and bad props
// after code is moved around.
import 'fake-indexeddb/auto'
import { describe, it, expect, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
async function render(el) {
  const div = document.createElement('div')
  document.body.appendChild(div)
  const root = createRoot(div)
  await act(async () => { root.render(el) })
  // let async effects (IndexedDB counts, mocked fetches) settle before unmounting
  await act(async () => { await new Promise(r => setTimeout(r, 50)) })
  const html = div.innerHTML
  await act(async () => root.unmount())
  div.remove()
  return html
}

vi.mock('../src/supabase', () => {
  const q = { select: () => q, eq: () => q, order: () => q, range: () => q, maybeSingle: () => q, single: () => q, then: r => r({ data: [], error: null }) }
  return { supabase: { from: () => q, auth: { signOut: () => {}, getSession: async () => ({ data: {} }) }, rpc: () => q } }
})

const today = new Date().toISOString().slice(0, 10)
const clients = [
  { id: 'c1', name: 'Sun Power', company: 'Sun Power EPC', phone: '9876543210', stage: 'active', temperature: 'hot', potential_revenue: 50000, created_at: '2026-10-01T10:00:00+05:30', next_action_due: today, district: 'Surat' },
  { id: 'c2', name: 'Ravi Solar', phone: '+91 98765 43211', stage: 'proposal', temperature: 'warm', proposal_value: 30000, created_at: '2026-11-10T10:00:00+05:30', next_action_due: '2026-11-01' },
  { id: 'c3', name: 'Old Lead', stage: 'dead', created_at: '2026-01-01T10:00:00+05:30' },
]
const deals = [{ id: 'd1', client_id: 'c1', pricing_model: 'recurring', billing_cadence: '1m', deal_value: 50000, net_price: 5000, next_reminder_at: today, created_at: '2026-11-15T10:00:00+05:30' }]
const payments = [
  { id: 'p1', deal_id: 'd1', kind: 'recurring_period', amount: 5900, paid: false, due_date: today, label: 'Dec' },
  { id: 'p2', deal_id: 'd1', kind: 'first_month', amount: 5900, paid: true, paid_at: '2026-11-15', due_date: '2026-11-15' },
]
const contactLogs = [{ id: 'l1', client_id: 'c1', method: 'Phone call', note: 'Called', contacted_at: '2026-12-01T11:00:00+05:30' }]
const noop = () => {}

const screens = {
  Dashboard: async () => (await import('../src/components/DashboardRedesign')).default,
  TopBar: async () => (await import('../src/components/TopBar')).default,
  Today: async () => (await import('../src/components/TodayView')).default,
  Payments: async () => (await import('../src/components/PaymentsPage')).default,
  LeadScreen: async () => (await import('../src/components/DetailModal')).default,
  ClientTab: async () => (await import('../src/components/ClientTab')).default,
  PaymentRecord: async () => (await import('../src/components/PaymentRecordModal')).default,
}
const props = {
  Dashboard: { clients, contactLogs, deals, payments, pipelineSnapshots: [] },
  TopBar: { view: 'today', onNavigate: noop, todayBadge: 2, activeClientCount: 1, urgentTaskCount: 0, sync: { isOnline: true, pendingCount: 0, failedCount: 0, syncing: false }, pipelineRevenue: 80000, onSearch: noop, onExport: noop, onAddLead: noop },
  Today: { clients, deals, payments, onCardClick: noop, onDragStart: noop, onDrop: noop, onPaymentReminderDone: noop },
  Payments: { clients, deals, payments, onOpenClient: noop, onRefresh: noop, onExport: noop, onRequirePlanChange: noop },
  LeadScreen: { client: clients[0], contactLogs, tasks: [], onSave: noop, onPostLogUpdate: noop, onDelete: noop, onLogContact: noop, onClose: noop, saving: false },
  ClientTab: { client: clients[0] },
  PaymentRecord: { client: clients[0], existingDeal: deals[0], onSkip: noop, onSaved: noop, onError: noop },
}

describe('screens render', () => {
  for (const name of Object.keys(screens)) {
    it(name, async () => {
      const Screen = await screens[name]()
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
      const html = await render(<Screen {...props[name]} />)
      const reactErrors = errors.mock.calls.filter(c => !String(c[0]).includes('not wrapped in act'))
      errors.mockRestore()
      expect(reactErrors).toEqual([])
      expect(html.length).toBeGreaterThan(50)
    })
  }
  it('Delivery and onboarding sections', async () => {
    const { DeliverySection, OnboardingSection } = await import('../src/components/client/DeliveryAndOnboarding')
    const html = await render(<>
      <DeliverySection deal={{ ...deals[0], delivery_status: true, delivered_at: '2026-11-20', product_sold: 'CRM app' }} onMarkDelivered={noop} onUndoDelivered={noop} />
      <OnboardingSection steps={[{ id: 's1', step_label: 'Kickoff', completed: true }, { id: 's2', step_label: 'Training', completed: false }]} onToggle={noop} onUpdate={noop} />
    </>)
    expect(html).toContain('Support window')
    expect(html).toContain('1/2')
  })
  it('App (loading state)', async () => {
    const App = (await import('../src/App')).default
    expect(await render(<App />)).toContain('Dyzen Solar Technologies')
  })
})
