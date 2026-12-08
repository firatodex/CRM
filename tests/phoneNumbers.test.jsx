// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
vi.mock('../src/supabase', () => ({ supabase: {} }))
import { NumberRow } from '../src/components/lead/PhoneNumbers'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

describe('main number row', () => {
  it('shows the number in two halves and switches to a text box on ✎', async () => {
    const div = document.createElement('div'); document.body.appendChild(div)
    const root = createRoot(div)
    const onPhoneChange = vi.fn()
    await act(async () => root.render(<NumberRow name="Main number" role="Primary" phone="7046612340" onPhoneChange={onPhoneChange} />))
    expect(div.querySelector('a[href^="tel:"]').textContent).toContain('70466 12340')
    expect(div.querySelector('input')).toBeNull()
    await act(async () => div.querySelector('button[aria-label="Edit phone: Main number"]').click())
    expect(div.querySelector('input[aria-label="Phone: Main number"]').value).toBe('7046612340')
    await act(async () => root.unmount()); div.remove()
  })
  it('lets a contact person number be edited and saves it when leaving the box', async () => {
    const div = document.createElement('div'); document.body.appendChild(div)
    const root = createRoot(div)
    const onPhoneCommit = vi.fn()
    await act(async () => root.render(<NumberRow editable name="Nikhil" role="Accounts" phone="9876543210"
      onEdit={() => {}} onRemove={() => {}} onPhoneChange={() => {}} onPhoneCommit={onPhoneCommit} />))
    expect(div.querySelector('a[href^="tel:"]').textContent).toContain('98765 43210')
    await act(async () => div.querySelector('button[aria-label="Edit phone: Nikhil"]').click())
    const input = div.querySelector('input[aria-label="Phone: Nikhil"]')
    expect(input).not.toBeNull()
    await act(async () => input.blur())
    expect(onPhoneCommit).toHaveBeenCalledWith('9876543210')
    expect(div.querySelector('button[title="Remove"]')).not.toBeNull()
    await act(async () => root.unmount()); div.remove()
  })
  it('shows a text box straight away when there is no number yet', async () => {
    const div = document.createElement('div'); document.body.appendChild(div)
    const root = createRoot(div)
    await act(async () => root.render(<NumberRow name="Main number" role="Primary" phone="" onPhoneChange={() => {}} />))
    expect(div.querySelector('input[aria-label="Phone: Main number"]')).not.toBeNull()
    await act(async () => root.unmount()); div.remove()
  })
})
