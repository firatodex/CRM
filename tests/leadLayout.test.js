import { describe, it, expect, vi } from 'vitest'
vi.mock('../src/supabase', () => ({ supabase: {} }))
import { tabsForStage, defaultTabForStage, validTab, clientMoneySummary } from '../src/utils/leadLayout'

describe('lead screen tabs', () => {
  it('shows at most 5 tabs for every stage', () => {
    for (const st of ['lead', 'contacted', 'proposal', 'active', 'dead', undefined]) {
      expect(tabsForStage(st).length).toBeLessThanOrEqual(5)
    }
  })
  it('matches the agreed tabs per stage', () => {
    expect(tabsForStage('contacted')).toEqual(['Log', 'History', 'Discovery', 'Nearby'])
    expect(tabsForStage('proposal')).toEqual(['Log', 'History', 'Discovery', 'Agreement'])
    expect(tabsForStage('active')).toEqual(['Client', 'Log', 'History', 'Agreement', 'Journal'])
  })
  it('opens active clients on Client and others on Log', () => {
    expect(defaultTabForStage('active')).toBe('Client')
    expect(defaultTabForStage('lead')).toBe('Log')
  })
  it('falls back when the current tab is not offered for the stage', () => {
    expect(validTab('Discovery', 'active')).toBe('Client')
    expect(validTab('Journal', 'contacted')).toBe('Log')
    expect(validTab('History', 'active')).toBe('History')
  })
})

describe('clientMoneySummary', () => {
  const today = '2026-12-07'
  const deal = { id: 'd1', client_id: 'c1', pricing_model: 'recurring', billing_cadence: '1m', net_price: 5000, next_reminder_at: '2026-12-20', created_at: '2026-11-01' }
  it('returns null without a plan', () => {
    expect(clientMoneySummary('c1', [], [], today)).toBeNull()
  })
  it('shows the plan and the earliest unpaid payment, ignoring voids', () => {
    const pays = [
      { id: 'p0', deal_id: 'd1', amount: 0, paid: false, due_date: '2026-11-01', label: 'Void' },
      { id: 'p1', deal_id: 'd1', amount: 5900, paid: false, due_date: '2026-12-07' },
      { id: 'p2', deal_id: 'd1', amount: 5900, paid: false, due_date: '2027-01-07' },
    ]
    const m = clientMoneySummary('c1', [deal], pays, today)
    expect(m.plan).toBe('₹5K / Monthly')
    expect(m.next.label).toBe('₹5.9K due today')
    expect(m.next.tone).toBe('warn')
  })
  it('marks overdue payments as danger', () => {
    const m = clientMoneySummary('c1', [deal], [{ id: 'p1', deal_id: 'd1', amount: 5900, paid: false, due_date: '2026-11-20' }], today)
    expect(m.next.tone).toBe('danger')
    expect(m.status.label).toBe('Overdue')
  })
  it('falls back to the next bill date when nothing is unpaid', () => {
    const m = clientMoneySummary('c1', [deal], [{ id: 'p1', deal_id: 'd1', amount: 5900, paid: true, due_date: '2026-11-01' }], today)
    expect(m.next.label).toMatch(/^Next bill 20 Dec/)
  })
  it('labels one-time deals', () => {
    const one = { id: 'd2', client_id: 'c1', pricing_model: 'one_time', net_price: 45000, created_at: '2026-11-01' }
    expect(clientMoneySummary('c1', [one], [{ deal_id: 'd2', amount: 45000, paid: true }], today).plan).toBe('₹45K one-time')
  })
})
