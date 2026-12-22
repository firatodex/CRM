/** "KHUSHI IRRIGATION AND SOLAR LLP" → "Khushi Irrigation And Solar": the way it is said on a call. */
export function spokenCompany(name) {
  const clean = String(name || '').replace(/\b(llp|pvt\.?|private|ltd\.?|limited)(?=\W|$)/gi, '').replace(/[\s,.-]+$/, '').replace(/\s+/g, ' ').trim()
  if (clean !== clean.toUpperCase()) return clean
  return clean.toLowerCase().replace(/(^|[\s&-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
}

export function openerText(line, company) {
  return String(line || '').replace('{company}', spokenCompany(company) || 'your company')
}
