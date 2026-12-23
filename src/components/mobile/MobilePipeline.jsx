import { useEffect, useMemo, useState } from 'react'
import { PIPELINE_STAGES, SOURCES, TEMPERATURES } from '../../stages'
import { QUAL_STATUSES, QUAL_STATUS_ORDER } from '../../qualChecks'
import { applyFilters } from '../FilterBar'
import ClientCard from '../ClientCard'
import Sheet from './Sheet'
import { IcFilter } from './icons'
import { todayStr } from '../../utils'
import { sortByActivity } from '../../utils/leadActivity'

const PAGE = 40
const EMPTY = { search: '', temperature: '', source: '', overdueOnly: false, qualStatus: '' }

/** Phone pipeline: one stage at a time as a plain list, filters tucked into a sheet. */
export default function MobilePipeline({ clients, filters, onFiltersChange, qualLatest, leadActivity, onCardClick }) {
  const [stageKey, setStageKey] = useState(() => {
    try { return localStorage.getItem('m-stage') || 'lead' } catch { return 'lead' }
  })
  const [shown, setShown] = useState(PAGE)
  const [sheet, setSheet] = useState(false)
  const today = todayStr()

  const byStage = useMemo(() => {
    const out = {}
    for (const s of PIPELINE_STAGES) {
      const f = applyFilters(clients.filter(c => c.stage === s.key), filters, today, qualLatest)
      out[s.key] = s.key === 'lead' ? sortByActivity(f, leadActivity) : f
    }
    return out
  }, [clients, filters, today, qualLatest, leadActivity])

  const stage = PIPELINE_STAGES.find(s => s.key === stageKey) || PIPELINE_STAGES[0]
  const list = byStage[stage.key] || []
  const activeCount = Object.values(filters).filter(Boolean).length

  useEffect(() => { setShown(PAGE) }, [stageKey, filters])
  function pick(k) {
    setStageKey(k)
    try { localStorage.setItem('m-stage', k) } catch { /* private mode */ }
  }

  return (
    <div className="m-pipe">
      <div className="m-pipe-bar">
        <label className="m-stage-pick">
          <span className="stage-dot" style={{ background: stage.color }} />
          <select value={stage.key} onChange={e => pick(e.target.value)} aria-label="Stage">
            {PIPELINE_STAGES.map(s => (
              <option key={s.key} value={s.key}>{s.label} · {byStage[s.key]?.length ?? 0}</option>
            ))}
          </select>
          <svg className="m-stage-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6"/></svg>
        </label>
        <button className={`m-filter-btn ${activeCount ? 'on' : ''}`} onClick={() => setSheet(true)}>
          <IcFilter /> Filters{activeCount > 0 && <span className="m-filter-count">{activeCount}</span>}
        </button>
      </div>

      {activeCount > 0 && (
        <div className="m-filter-summary">
          {list.length} shown with filters
          <button onClick={() => onFiltersChange(EMPTY)}>Clear</button>
        </div>
      )}

      <div className="m-list">
        {list.length === 0
          ? <div className="empty-col">No leads here{activeCount ? ' with these filters' : ''}</div>
          : list.slice(0, shown).map(c => (
              <ClientCard key={c.id} client={c} installs={stage.key === 'lead' ? leadActivity?.[c.id] : undefined}
                onClick={onCardClick} onDragStart={() => {}} />
            ))}
        {list.length > shown && (
          <button className="btn btn-secondary m-more-btn" onClick={() => setShown(n => n + PAGE)}>
            Show more ({list.length - shown} left)
          </button>
        )}
      </div>

      <Sheet open={sheet} title="Filters" onClose={() => setSheet(false)}
        footer={<>
          <button className="btn btn-secondary" onClick={() => onFiltersChange(EMPTY)} disabled={!activeCount}>Clear all</button>
          <button className="btn btn-primary" onClick={() => setSheet(false)}>Show {list.length}</button>
        </>}>
        <div className="m-field">
          <span className="m-field-label">Search</span>
          <input className="filter-search m-input" value={filters.search} placeholder="Name, company, city, notes…"
            onChange={e => onFiltersChange({ ...filters, search: e.target.value })} />
        </div>
        <div className="m-field">
          <span className="m-field-label">Temperature</span>
          <div className="m-seg">
            {TEMPERATURES.map(t => (
              <button key={t.key} className={filters.temperature === t.key ? 'on' : ''}
                onClick={() => onFiltersChange({ ...filters, temperature: filters.temperature === t.key ? '' : t.key })}>
                {t.emoji} {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="m-field">
          <span className="m-field-label">Source</span>
          <select className="filter-select m-input" value={filters.source} onChange={e => onFiltersChange({ ...filters, source: e.target.value })}>
            <option value="">All sources</option>
            {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="m-field">
          <span className="m-field-label">PSDM status</span>
          <select className="filter-select m-input" value={filters.qualStatus || ''} onChange={e => onFiltersChange({ ...filters, qualStatus: e.target.value })}>
            <option value="">All PSDM</option>
            {QUAL_STATUS_ORDER.map(k => <option key={k} value={k}>{QUAL_STATUSES[k].label}</option>)}
          </select>
        </div>
        <label className="m-check">
          <input type="checkbox" checked={!!filters.overdueOnly} onChange={e => onFiltersChange({ ...filters, overdueOnly: e.target.checked })} />
          Overdue only
        </label>
      </Sheet>
    </div>
  )
}
