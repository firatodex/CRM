import { useState } from 'react'
import { supabase } from '../../supabase'
import { formatCurrency } from '../../utils'
import Sheet from './Sheet'
import InstallHelp from './InstallHelp'
import { useInstallApp } from '../../hooks/useInstallApp'
import {
  IcToday, IcPipeline, IcClients, IcDashboard, IcMore,
  IcPayments, IcMap, IcBook, IcSettings, IcDownload, IcInstall, IcLogout,
} from './icons'

const MORE_VIEWS = ['payments', 'territory', 'lessons', 'settings', 'tasks']

/** Phone-only bottom menu: the four screens used most, everything else under More. */
export default function MobileNav({ view, onNavigate, todayBadge, activeClientCount, pipelineRevenue, onExport }) {
  const [moreOpen, setMoreOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const app = useInstallApp()

  const tabs = [
    { key: 'today', label: 'Today', Icon: IcToday, badge: todayBadge },
    { key: 'pipeline', label: 'Pipeline', Icon: IcPipeline },
    { key: 'active', label: 'Clients', Icon: IcClients },
    { key: 'dashboard', label: 'Dashboard', Icon: IcDashboard },
  ]
  const go = v => { setMoreOpen(false); onNavigate(v) }

  async function install() {
    const r = await app.install()
    if (r === 'manual') { setMoreOpen(false); setHelpOpen(true) }
  }

  return (
    <>
      <nav className="m-nav" aria-label="Main">
        {tabs.map(({ key, label, Icon, badge }) => (
          <button key={key} className={`m-nav-btn ${view === key ? 'active' : ''}`} onClick={() => go(key)}
            aria-current={view === key ? 'page' : undefined}>
            <span className="m-nav-ic"><Icon />{badge > 0 && <span className="m-nav-badge">{badge > 99 ? '99+' : badge}</span>}</span>
            <span className="m-nav-label">{label}</span>
          </button>
        ))}
        <button className={`m-nav-btn ${MORE_VIEWS.includes(view) || moreOpen ? 'active' : ''}`} onClick={() => setMoreOpen(true)}>
          <span className="m-nav-ic"><IcMore /></span>
          <span className="m-nav-label">More</span>
        </button>
      </nav>

      <Sheet open={moreOpen} title="More" onClose={() => setMoreOpen(false)}>
        {pipelineRevenue > 0 && (
          <div className="m-more-stat">
            <span>Pipeline value</span><b>{formatCurrency(pipelineRevenue)}</b>
          </div>
        )}
        <div className="m-more-list">
          <MoreItem Icon={IcPayments} label="Payments" active={view === 'payments'} onClick={() => go('payments')} />
          <MoreItem Icon={IcMap} label="Territory" active={view === 'territory'} onClick={() => go('territory')} />
          <MoreItem Icon={IcBook} label="Lessons" active={view === 'lessons'} onClick={() => go('lessons')} />
          <MoreItem Icon={IcSettings} label="Settings" active={view === 'settings'} onClick={() => go('settings')} />
          <MoreItem Icon={IcDownload} label="Export data" onClick={() => { setMoreOpen(false); onExport() }} />
          {!app.installed && (
            <MoreItem Icon={IcInstall} label="Install app on this phone" accent onClick={install} />
          )}
          <MoreItem Icon={IcLogout} label="Sign out" onClick={() => supabase.auth.signOut()} />
        </div>
        {activeClientCount > 0 && <div className="m-more-note">{activeClientCount} active clients</div>}
      </Sheet>

      <InstallHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  )
}

function MoreItem({ Icon, label, onClick, active, accent }) {
  return (
    <button className={`m-more-item ${active ? 'active' : ''} ${accent ? 'accent' : ''}`} onClick={onClick}>
      <span className="m-more-ic"><Icon /></span>{label}
    </button>
  )
}
