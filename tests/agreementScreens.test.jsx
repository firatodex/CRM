// @vitest-environment jsdom
// The new screens render with realistic data: public signing page, Agreement tab,
// Settings, Journal and Lessons. Supabase and the edge function are mocked.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
HTMLCanvasElement.prototype.getContext = () => null // jsdom has no canvas
async function mount(el) {
  const div = document.createElement('div')
  document.body.appendChild(div)
  const root = createRoot(div)
  await act(async () => { root.render(el) })
  await act(async () => { await new Promise(r => setTimeout(r, 30)) })
  return { div, unmount: async () => { await act(async () => root.unmount()); div.remove() } }
}

const settingsRows = [
  { key: 'company', value: { name: 'DYZEN Solar Technologies', gstin: '24CNIPD2882E1Z7' } },
  { key: 'email', value: { provider: 'resend', from_email: '', from_name: 'DYZEN' } },
  { key: 'agreement_defaults', value: { link_valid_days: 14, changes_days: 30, support_days: 90 } },
  { key: 'agreement_terms', value: { version: 1, text: '1. Scope\n1.1 Only what is listed.' } },
  { key: 'product_templates', value: [{ product: 'CRM Software', provides: ['Setup', 'Training'], client_duties: ['Point person'] }] },
]
const content = {
  title: 'Scope of Work & Service Agreement', prepared_on: '2026-12-07', product: 'CRM Software',
  company: { name: 'DYZEN Solar Technologies' }, client: { name: 'Sagarbhai', company: 'Sagar Solar', phone: '9876543210', email: 'a@b.in' },
  provides: ['Setup', 'Training'], client_duties: ['Point person'], go_live_date: '2027-01-05', changes_days: 30, support_days: 90,
  commercials: [{ label: 'Amount', value: '₹36,000 + GST 18% (₹6,480) = ₹42,480' }], notes: '', terms: { version: 1, text: '1. Scope' },
}
const db = { agreements: [], deals: [], app_settings: settingsRows, client_journal: [], client_profile: null, payments: [] }
const invoke = vi.fn()

vi.mock('../src/supabase', () => {
  const chain = table => {
    const q = {
      select: () => q, eq: () => q, in: () => q, order: () => q, limit: () => q,
      insert: () => q, update: () => q, upsert: () => q, single: () => q,
      maybeSingle: () => { q._single = true; return q },
      then: r => r({ data: q._single ? db[table] : (db[table] ?? []), error: null }),
    }
    return q
  }
  return { supabase: {
    from: t => chain(t),
    rpc: () => ({ then: r => r({ data: [{ name: 'email_api_key', is_set: false }], error: null }) }),
    functions: { invoke: (...a) => invoke(...a) },
    storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: 'x' } }) }) },
  } }
})

beforeEach(() => { invoke.mockReset() })

describe('public signing page', () => {
  it('open agreement: shows the document and the sign form', async () => {
    invoke.mockResolvedValue({ data: { status: 'open', version: 1, content }, error: null })
    const { default: Page } = await import('../src/components/agreement/AgreementSignPage')
    const { div, unmount } = await mount(<Page token="tok_abcdefghijklmnopqrstuvwxyz" />)
    expect(invoke).toHaveBeenCalledWith('agreements', { body: { action: 'view', token: 'tok_abcdefghijklmnopqrstuvwxyz' } })
    expect(div.textContent).toContain('Sagar Solar')
    expect(div.textContent).toContain('₹42,480')
    expect(div.textContent).toContain('Agree and sign')
    // signing without ticking the box is refused before calling the server
    const btn = [...div.querySelectorAll('button')].find(b => b.textContent === 'Agree and sign')
    await act(async () => { btn.click() })
    expect(div.textContent).toContain('Please tick the box to agree.')
    expect(invoke).toHaveBeenCalledTimes(1)
    await unmount()
  })
  it('signed agreement: shows who signed, no form', async () => {
    invoke.mockResolvedValue({ data: { status: 'signed', version: 1, content, signer_name: 'Sagar Patel', signed_at: '2026-12-07T08:00:00Z', signature_png: 'data:image/png;base64,AAA', doc_hash: 'abc123' }, error: null })
    const { default: Page } = await import('../src/components/agreement/AgreementSignPage')
    const { div, unmount } = await mount(<Page token="tok_abcdefghijklmnopqrstuvwxyz" />)
    expect(div.textContent).toContain('Signed by Sagar Patel')
    expect(div.textContent).toContain('abc123')
    expect(div.textContent).not.toContain('Agree and sign')
    await unmount()
  })
  it('bad link: shows the error', async () => {
    invoke.mockResolvedValue({ data: { error: 'This link is not valid.' }, error: null })
    const { default: Page } = await import('../src/components/agreement/AgreementSignPage')
    const { div, unmount } = await mount(<Page token="tok_abcdefghijklmnopqrstuvwxyz" />)
    expect(div.textContent).toContain('This link is not valid.')
    await unmount()
  })
})

describe('CRM screens', () => {
  const client = { id: 'c1', name: 'Sagarbhai', company: 'Sagar Solar', phone: '9876543210', stage: 'active' }
  it('Agreement tab: no agreement yet → New agreement', async () => {
    db.agreements = []
    const { AgreementTab } = await import('../src/components/agreement/AgreementTab')
    const { div, unmount } = await mount(<AgreementTab client={client} />)
    expect(div.textContent).toContain('+ New agreement')
    await unmount()
  })
  it('Agreement tab: draft → editor with send button', async () => {
    db.agreements = [{ id: 'a1', version: 1, status: 'draft', content, token: 't'.repeat(32) }]
    const { AgreementTab } = await import('../src/components/agreement/AgreementTab')
    const { div, unmount } = await mount(<AgreementTab client={client} />)
    expect(div.textContent).toContain('Agreement v1')
    expect(div.textContent).toContain('Send for signing')
    expect(div.querySelector('textarea').value).toContain('Setup')
    await unmount()
  })
  it('Agreement tab: signed → signer and PDF button', async () => {
    db.agreements = [{ id: 'a1', version: 1, status: 'signed', content, token: 't'.repeat(32), sent_at: '2026-12-06T08:00:00Z', signed_at: '2026-12-07T08:00:00Z', signer_name: 'Sagar Patel', pdf_path: 'c1/a1-v1.pdf' }]
    const { AgreementTab } = await import('../src/components/agreement/AgreementTab')
    const { div, unmount } = await mount(<AgreementTab client={client} />)
    expect(div.textContent).toContain('Signed')
    expect(div.textContent).toContain('Sagar Patel')
    expect(div.textContent).toContain('Signed PDF')
    await unmount()
  })
  it('Settings page renders every section', async () => {
    const { default: SettingsPage } = await import('../src/components/settings/SettingsPage')
    const { div, unmount } = await mount(<SettingsPage />)
    for (const t of ['Company details', 'Email sending', 'Agreement defaults', 'Terms & conditions (version 1)', 'Scope templates per product', 'not set'])
      expect(div.textContent).toContain(t)
    await unmount()
  })
  it('Journal tab and Lessons page render', async () => {
    db.client_journal = [{ id: 'j1', client_id: 'c1', category: 'lesson', note: 'Send data checklist on day one', rating: 4, created_at: '2026-12-07T08:00:00Z', clients: { id: 'c1', company: 'Sagar Solar' } }]
    const { JournalTab } = await import('../src/components/journal/JournalTab')
    let m = await mount(<JournalTab client={client} />)
    expect(m.div.textContent).toContain('Client profile')
    expect(m.div.textContent).toContain('Send data checklist on day one')
    await m.unmount()
    const { default: LessonsPage } = await import('../src/components/journal/LessonsPage')
    m = await mount(<LessonsPage />)
    expect(m.div.textContent).toContain('Sagar Solar')
    await m.unmount()
  })
})
