import { useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { formatCurrency } from '../utils'
import { IcSearch, IcPlus } from './mobile/icons'

/** Flip to true to put Desk back in the top nav. The Desk screen is still wired in App. */
const SHOW_DESK_NAV = false

/** Top bar: logo, main navigation, offline-sync status, pipeline value and quick actions. */
export default function TopBar({
  view, onNavigate, todayBadge, activeClientCount, urgentTaskCount,
  sync, pipelineRevenue, onSearch, onExport, onAddLead, isPhone,
}) {
  const navRef = useRef(null)
  // On small screens the tabs scroll sideways: keep the open one in view
  useEffect(() => {
    navRef.current?.querySelector('.active')?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [view])
  const { isOnline, pendingCount, failedCount, syncing } = sync
  const syncChip = (!isOnline || pendingCount > 0 || failedCount > 0 || syncing) && (
    <span
      className={`sync-status ${!isOnline ? 'sync-offline' : failedCount > 0 ? 'sync-failed' : 'sync-pending'}`}
      title={
        !isOnline ? `Offline — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued`
        : failedCount > 0 ? `${failedCount} action${failedCount !== 1 ? 's' : ''} failed to sync`
        : syncing ? 'Syncing…'
        : `${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued`
      }
    >
      {!isOnline ? `⚡ Offline${pendingCount > 0 ? ` · ${pendingCount}` : ''}`
        : failedCount > 0 ? `⚠ ${failedCount} failed`
        : syncing ? '↻ Syncing…'
        : `↻ ${pendingCount} queued`}
    </span>
  )

  // Phones: one slim row. Navigation lives in the bottom menu (MobileNav).
  if (isPhone) {
    return (
      <div className="topbar m-top">
        <div className="topbar-left">
          <img className="topbar-mark" src="/dyzen-logo.svg" alt="" width="30" height="30" />
          <span className="m-top-title">Dyzen Solar</span>
        </div>
        <div className="topbar-right">
          {syncChip}
          <button className="btn-icon" onClick={onSearch} aria-label="Search"><IcSearch /></button>
          <button className="m-add" onClick={onAddLead} aria-label="Add lead"><IcPlus /></button>
        </div>
      </div>
    )
  }

  return (
    <div className="topbar">
      <div className="topbar-left">
        <img className="topbar-mark" src="/dyzen-logo.svg" alt="" width="34" height="34" />
        <span className="topbar-logo">Dyzen Solar Technologies</span>
      </div>
      <nav ref={navRef} className="topbar-nav" aria-label="Main">
        <button className={`nav-btn ${view === 'pipeline' ? 'active' : ''}`} onClick={() => onNavigate('pipeline')}>
          Pipeline
        </button>
        <button className={`nav-btn ${view === 'today' ? 'active' : ''}`} onClick={() => onNavigate('today')}>
          Today
          {todayBadge > 0 && <span className="nav-badge red">{todayBadge}</span>}
        </button>
        <button className={`nav-btn ${view === 'dashboard' ? 'active' : ''}`} onClick={() => onNavigate('dashboard')}>
          Dashboard
        </button>
        {/* Active clients — won deals — now have their own view, with Archive accessible via toggle inside */}
        <button className={`nav-btn ${view === 'active' ? 'active' : ''}`} onClick={() => onNavigate('active')}>
          Clients
          {activeClientCount > 0 && <span className="nav-badge green">{activeClientCount}</span>}
        </button>
        <button className={`nav-btn ${view === 'payments' ? 'active' : ''}`} onClick={() => onNavigate('payments')}>
          Payments
        </button>
        <button className={`nav-btn ${view === 'territory' ? 'active' : ''}`} onClick={() => onNavigate('territory')}>
          Territory
        </button>
        <button className={`nav-btn ${view === 'lessons' ? 'active' : ''}`} onClick={() => onNavigate('lessons')}>
          Lessons
        </button>
        <button className={`nav-btn ${view === 'settings' ? 'active' : ''}`} onClick={() => onNavigate('settings')} title="Settings">
          Settings
        </button>
        {SHOW_DESK_NAV && (
          <button className={`nav-btn ${view === 'tasks' ? 'active' : ''}`} onClick={() => onNavigate('tasks')}>
            Desk
            {urgentTaskCount > 0 && <span className="nav-badge red">{urgentTaskCount}</span>}
          </button>
        )}
      </nav>
      <div className="topbar-right">
        {/* Offline sync status — always visible, never silent */}
        {syncChip}
        {pipelineRevenue > 0 && (
          <span className="topbar-revenue" title="Pipeline potential revenue">
            {formatCurrency(pipelineRevenue)}
          </span>
        )}
        <button className="btn-icon" onClick={onSearch} title="Search (/)" aria-label="Search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
        </button>
        <button className="btn-icon" onClick={onExport} title="Export data" aria-label="Export data">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>
          </svg>
        </button>
        <button className="btn btn-primary btn-sm topbar-add" onClick={onAddLead}>+ Add lead</button>
        <button className="btn-icon" onClick={() => supabase.auth.signOut()} title="Sign out" aria-label="Sign out">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>
    </div>
  )
}
