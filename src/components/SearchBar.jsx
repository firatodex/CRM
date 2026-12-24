import { useState, useRef, useEffect, useMemo } from 'react'
import { ALL_STAGES, TEMPERATURES } from '../stages'
import { supabase } from '../supabase'
import { phoneDigits, formatPhoneDisplay } from '../utils'

export default function SearchBar({ clients, onSelect, onClose }) {
  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const inputRef = useRef(null)
  const [altContacts, setAltContacts] = useState([]) // lead_contacts: alternate numbers per lead

  useEffect(() => {
    inputRef.current?.focus()
    supabase.from('lead_contacts').select('client_id, name, designation, phone')
      .then(({ data }) => setAltContacts(data || []))
  }, [])

  const q = query.toLowerCase().trim()
  // Memoized so we don't re-scan 900+ clients on every render —
  // only recomputes when the search query actually changes.
  // Phone search ignores spaces and +91/0 prefixes and also looks at alternate numbers
  const qDigits = q.replace(/\D/g, '').length >= 4 ? phoneDigits(q) : ''
  const results = useMemo(() => {
    if (!q) return []
    const altByClient = {}
    if (qDigits) {
      for (const a of altContacts) {
        if (a.phone && phoneDigits(a.phone).includes(qDigits)) altByClient[a.client_id] = a
      }
    }
    return clients
      .filter(c =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q) ||
        (qDigits && phoneDigits(c.phone).includes(qDigits)) ||
        altByClient[c.id] ||
        (c.business_type || '').toLowerCase().includes(q) ||
        (c.pain_point || '').toLowerCase().includes(q)
      )
      .slice(0, 10)
      .map(c => ({ ...c, _altMatch: qDigits && !phoneDigits(c.phone).includes(qDigits) ? altByClient[c.id] : null }))
  }, [q, qDigits, clients, altContacts])

  function handleKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIdx(i => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIdx(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      onSelect(results[selectedIdx])
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  useEffect(() => { setSelectedIdx(0) }, [query])

  const stageMap = Object.fromEntries(ALL_STAGES.map(s => [s.key, s]))

  return (
    <div className="overlay search-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="search-container">
        <div className="search-input-row">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input
            ref={inputRef}
            className="search-input"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Search leads by name, company, phone or alternate number..."
          />
          <kbd className="kbd hide-phone">esc</kbd>
        </div>
        {results.length > 0 && (
          <div className="search-results">
            {results.map((c, i) => {
              const stage = stageMap[c.stage]
              const temp = TEMPERATURES.find(t => t.key === c.temperature)
              return (
                <div
                  key={c.id}
                  className={`search-result ${i === selectedIdx ? 'selected' : ''}`}
                  onClick={() => onSelect(c)}
                  onMouseEnter={() => setSelectedIdx(i)}
                >
                  <div className="search-result-main">
                    {temp && <span className="temp-badge-sm">{temp.emoji}</span>}
                    <span className="search-result-name">{c.name}</span>
                    {c.company && <span className="search-result-company">{c.company}</span>}
                    {c._altMatch && (
                      <span className="search-result-company" title="Matched an alternate number">
                        · alt: {c._altMatch.name}{c._altMatch.designation ? ` (${c._altMatch.designation})` : ''} {formatPhoneDisplay(c._altMatch.phone)}
                      </span>
                    )}
                  </div>
                  {stage && (
                    <span className="search-result-stage" style={{ color: stage.text }}>
                      {stage.label}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
        {q && results.length === 0 && (
          <div className="search-empty">No results for "{query}"</div>
        )}
      </div>
    </div>
  )
}
