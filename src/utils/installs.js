// PM Surya Ghar install figures for one lead, from the client_installs() RPC row.
// Pinned by tests/installs.test.js.

/**
 * total     = Gujarat installs in the latest portal snapshot
 * india     = all-India installs, only when it differs from Gujarat
 * lastMonth = latest − previous snapshot (≈ one month apart; null without a previous one)
 */
export function summarizeInstalls(row) {
  if (!row) return null
  const total = Number(row.gujarat_installs) || 0
  const india = Number(row.india_installs) || 0
  const hasPrev = row.prev_snapshot_date && row.prev_gujarat_installs != null
  return {
    vendorName: row.vendor_name || '',
    total,
    india: india !== total ? india : null,
    lastMonth: hasPrev ? Math.max(0, total - (Number(row.prev_gujarat_installs) || 0)) : null,
    from: hasPrev ? row.prev_snapshot_date : null,
    asOf: row.snapshot_date || null,
  }
}
