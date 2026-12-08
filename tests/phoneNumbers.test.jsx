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
    await act(async () => div.querySelector('button[aria-label="Edit main number"]').click())
    expect(div.querySelector('input[aria-label="Main number"]').value).toBe('7046612340')
    await act(async () => root.unmount()); div.remove()
  })
  it('shows a text box straight away when there is no number yet', async () => {
    const div = document.createElement('div'); document.body.appendChild(div)
    const root = createRoot(div)
    await act(async () => root.render(<NumberRow name="Main number" role="Primary" phone="" onPhoneChange={() => {}} />))
    expect(div.querySelector('input[aria-label="Main number"]')).not.toBeNull()
    await act(async () => root.unmount()); div.remove()
  })
})
