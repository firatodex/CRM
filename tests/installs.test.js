import { describe, it, expect } from 'vitest'
import { summarizeInstalls } from '../src/utils/installs'

const row = {
  vendor_name: 'GROWTECH ENERGY', snapshot_date: '2026-12-03', gujarat_installs: 324, india_installs: 324,
  prev_snapshot_date: '2026-10-30', prev_gujarat_installs: 299, prev_india_installs: 299,
}

describe('summarizeInstalls', () => {
  it('total, last month (latest − previous) and the snapshot dates', () => {
    expect(summarizeInstalls(row)).toEqual({
      vendorName: 'GROWTECH ENERGY', total: 324, india: null, lastMonth: 25, from: '2026-10-30', asOf: '2026-12-03',
    })
  })
  it('shows all-India only when it differs from Gujarat', () => {
    expect(summarizeInstalls({ ...row, india_installs: 900 }).india).toBe(900)
  })
  it('no previous snapshot (new vendor) → lastMonth null', () => {
    const s = summarizeInstalls({ ...row, prev_snapshot_date: null, prev_gujarat_installs: null })
    expect(s.lastMonth).toBeNull()
    expect(s.from).toBeNull()
  })
  it('never negative if the portal count drops', () => {
    expect(summarizeInstalls({ ...row, prev_gujarat_installs: 330 }).lastMonth).toBe(0)
  })
  it('no match → null', () => {
    expect(summarizeInstalls(null)).toBeNull()
  })
})
