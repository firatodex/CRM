import { describe, it, expect, vi } from 'vitest'
vi.mock('../src/supabase', () => ({ supabase: {} }))
import { sortByActivity } from '../src/utils/leadActivity'

describe('sortByActivity', () => {
  const leads = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }]
  const act = { a: { added: 5 }, b: { added: 120 }, c: { added: null }, e: { added: 35 } }
  it('puts the busiest last month first and leads without a figure at the bottom, in their old order', () => {
    expect(sortByActivity(leads, act).map(c => c.id)).toEqual(['b', 'e', 'a', 'c', 'd'])
  })
  it('keeps the order when there is no activity data yet', () => {
    expect(sortByActivity(leads, {}).map(c => c.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
  it('does not change the list it was given', () => {
    const copy = [...leads]
    sortByActivity(leads, act)
    expect(leads).toEqual(copy)
  })
})
