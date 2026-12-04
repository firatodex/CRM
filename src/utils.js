// Returns today's date as YYYY-MM-DD in LOCAL time (not UTC).
// Previously used toISOString() which returns UTC — in IST (UTC+5:30)
// this caused "today" to flip to tomorrow after 6:30 PM, hiding overdue items.
export function todayStr() {
  return localDateStr(new Date())
}

/** A Date → YYYY-MM-DD in LOCAL (IST) time. Never use toISOString() for this: it gives the UTC date. */
export function localDateStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** YYYY-MM-DD + n calendar days (n may be negative). */
export function addDays(iso, n) {
  const [y, m, d] = String(iso).split('-').map(Number)
  return localDateStr(new Date(y, m - 1, d + Number(n)))
}

/** '2026-12-04' → '4 Dec 2026' (also accepts full timestamps). */
export function formatDisplayDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  } catch {
    return iso
  }
}

/** Today + n days, as YYYY-MM-DD. */
export function daysFromToday(n) {
  return addDays(todayStr(), n)
}

export function formatDue(due) {
  if (!due) return null
  const d = new Date(due + 'T00:00:00')
  const diff = Math.round((d - new Date(todayStr() + 'T00:00:00')) / 86400000)
  if (diff < 0) return { label: `Overdue by ${Math.abs(diff)}d`, cls: 'overdue' }
  if (diff === 0) return { label: 'Due today', cls: 'today' }
  if (diff === 1) return { label: 'Due tomorrow', cls: 'tomorrow' }
  if (diff <= 7) return { label: `Due in ${diff}d`, cls: '' }
  return { label: 'Due ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), cls: '' }
}

export function formatRelativeTime(dateStr) {
  if (!dateStr) return null
  const d = new Date(dateStr)
  const now = new Date()
  const diffMs = now - d
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

// Full date + time for contact history log entries
export function formatDateTime(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined || amount === '') return '—'
  const num = Number(amount)
  if (isNaN(num)) return '—'
  if (num === 0) return '₹0'
  const sign = num < 0 ? '-' : ''
  const abs = Math.abs(num)
  if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(abs % 100000 === 0 ? 0 : 1) + 'L'
  if (abs >= 1000) return sign + '₹' + (abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1) + 'K'
  return sign + '₹' + abs.toLocaleString('en-IN')
}

// Build a WhatsApp link from a phone number.
// Strips all non-digits, then prepends 91 only if the number doesn't already
// start with the India country code — previously it blindly prepended 91 every
// time, producing wa.me/9191... for numbers already entered with the country code.
export function waLink(phone) {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (!digits) return null
  // If already starts with 91 and is 12 digits (91 + 10-digit mobile), use as-is
  // If it's a 10-digit number, prepend 91
  // Otherwise pass through as-is (handles +1, +44, etc. entered without +)
  let normalized = digits
  if (digits.length === 10) {
    normalized = '91' + digits
  }
  return `https://web.whatsapp.com/send?phone=${normalized}&text=`
}

// Display-only formatter: groups a 10-digit Indian mobile number as "XXXXX XXXXX"
// for visual scanning and easy dialing. Strips a leading +91/91/0 country/trunk
// prefix if present. Does NOT mutate stored data — purely cosmetic on render.
// Numbers that aren't a clean 10-digit Indian mobile (e.g. international numbers,
// landlines with extensions) are returned unchanged so nothing is misrepresented.
/** Core digits of a phone for matching: strips spaces, +91 / 91 / 0 prefixes. */
export function phoneDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

/** True when two stored phone numbers are the same number. */
export function samePhone(a, b) {
  const x = phoneDigits(a), y = phoneDigits(b)
  return !!x && x === y
}

export function formatPhoneDisplay(phone) {
  if (!phone) return phone
  const digits = phone.replace(/\D/g, '')
  let core = digits
  if (core.length === 12 && core.startsWith('91')) core = core.slice(2)
  else if (core.length === 11 && core.startsWith('0')) core = core.slice(1)
  if (core.length === 10) {
    return `${core.slice(0, 5)} ${core.slice(5)}`
  }
  return phone
}

export function exportCSV(clients) {
  const headers = ['Name','Company','Phone','Email','Stage','Temperature','Source','Potential Revenue','Pain Point','Website','Last Contacted','Notes']
  const rows = clients.map(c => [
    c.name, c.company, c.phone, c.email, c.stage, c.temperature, c.source,
    c.potential_revenue, c.pain_point, c.website, c.last_contacted_at, c.notes
  ].map(v => `"${(v ?? '').toString().replace(/"/g, '""')}"`))
  // CRLF row endings so Excel renders embedded newlines within quoted fields correctly
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `dyzen-solar-leads-${todayStr()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
