// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const db = vi.hoisted(() => ({}))
vi.mock('../src/supabase', () => ({
  supabase: { from: t => ({ select: () => ({ eq: () => Promise.resolve({ data: db[t] || [], error: null }) }) }) },
}))
import { openerText, spokenCompany } from '../src/utils/callBrief'
import { CallBrief } from '../src/components/lead/CallBrief'

async function text() {
  const div = document.createElement('div')
  const root = createRoot(div)
  await act(async () => { root.render(<CallBrief client={{ id: 'c', company: 'KHUSHI SOLAR LLP' }} />) })
  const out = div.textContent
  await act(async () => root.unmount())
  return out
}
const opener = { code: 'B', line: '{company} mein file kahan atakti hai?' }

describe('call brief', () => {
  it('says the company name the way it is spoken', () => {
    expect(spokenCompany('DUDANI RENEWABLES LLP')).toBe('Dudani Renewables')
    expect(spokenCompany('H & M COMPANY')).toBe('H & M Company')
    expect(spokenCompany('ABC Solar Pvt. Ltd.')).toBe('ABC Solar')
    expect(openerText(opener.line, '')).toBe('your company mein file kahan atakti hai?')
  })
  it('shows the opener and research before the first conversation', async () => {
    db.kasoti_trials = [{ outcome: null, kasoti_openers: opener }]
    db.lead_research = [{ match: 'sure', decision_maker: 'Manish Patel', facts: [{ text: '10 districts', url: 'https://x.in' }] }]
    const t = await text()
    expect(t).toContain('Khushi Solar mein file kahan atakti hai?')
    expect(t).toContain('Manish Patel')
  })
  it('hides the opener once the conversation is judged, and shows nothing for a company not found', async () => {
    db.kasoti_trials = [{ outcome: 'flat_no', kasoti_openers: opener }]
    db.lead_research = [{ match: 'not_found', facts: [] }]
    expect(await text()).toBe('')
  })
})
