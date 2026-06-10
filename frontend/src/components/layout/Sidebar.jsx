import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, MessageCircle, Package, AlertTriangle, ChevronRight } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'
import { useOutbreak } from '../../context/OutbreakContext'
import AgentControlPanel from './AgentControlPanel'

const tabs = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/stocks', label: 'Stocks', icon: Package },
  { to: '/alertes', label: 'Alertes', icon: AlertTriangle },
]

export default function Sidebar() {
  const { alertesCount } = useEpiGuard()
  const { outbreaks, activeOutbreak, switchOutbreak } = useOutbreak()
  const [pinned, setPinned] = useState(false)

  return (
    <div className={`sidebar-slot group ${pinned ? 'is-expanded' : ''}`}>
      <aside className="sidebar-panel">
        <div className="flex-shrink-0 h-3" aria-hidden />

        <nav className="flex-1 py-2 px-2 space-y-1 overflow-y-auto overflow-x-hidden scrollbar-thin min-h-0">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `nav-item flex items-center gap-3 min-h-[48px] rounded-tactical transition-all duration-200 border-l-4 w-full overflow-hidden px-2.5 ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container border-[var(--color-primary)]'
                    : 'text-on-surface-variant border-transparent hover:bg-surface-container-high'
                }`
              }
            >
              <Icon size={22} strokeWidth={2} className="flex-shrink-0" />
              <span
                className={`label-caps text-[11px] whitespace-nowrap overflow-hidden transition-all duration-200 ${
                  pinned
                    ? 'opacity-100 max-w-[140px]'
                    : 'opacity-0 max-w-0 group-hover:opacity-100 group-hover:max-w-[140px]'
                }`}
              >
                {label}
              </span>
              {label === 'Alertes' && alertesCount > 0 && (
                <span
                  className={`ml-auto bg-error-container text-error text-[10px] font-mono font-bold px-1.5 py-0.5 rounded flex-shrink-0 transition-opacity duration-200 ${
                    pinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {alertesCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div
          className="flex-shrink-0 border-t overflow-hidden p-2 group-hover:p-3 group-[.is-expanded]:p-3 transition-all duration-200"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            className={`w-full items-center justify-center gap-1 mb-2 py-1 text-[10px] font-mono uppercase transition-colors duration-200 ${
              pinned ? 'flex' : 'hidden group-hover:flex'
            }`}
            style={{ color: 'var(--color-muted)' }}
            title={pinned ? 'Réduire le menu' : 'Épingler le menu ouvert'}
          >
            <ChevronRight
              size={14}
              className={`transition-transform duration-200 ${pinned ? 'rotate-180' : ''}`}
            />
            {pinned ? 'Réduire' : 'Épingler'}
          </button>

          {outbreaks.length > 1 && (
            <select
              className={`w-full text-[10px] rounded-tactical px-2 py-1.5 mb-2 border bg-surface-container ${
                pinned ? 'block' : 'hidden group-hover:block'
              }`}
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-on-surface)' }}
              value={activeOutbreak?.id_outbreak || ''}
              onChange={(e) => switchOutbreak(e.target.value)}
              aria-label="Épidémie active"
            >
              {outbreaks.map((ob) => (
                <option key={ob.id_outbreak} value={ob.id_outbreak}>
                  {ob.pathogene} — {ob.ville}
                </option>
              ))}
            </select>
          )}

          <div className={pinned ? 'block min-w-0' : 'hidden group-hover:block min-w-0'}>
            <AgentControlPanel expanded />
          </div>
          <div className={pinned ? 'hidden' : 'block group-hover:hidden'}>
            <AgentControlPanel expanded={false} />
          </div>

          <p
            className={`text-center text-[10px] font-mono mt-2 ${pinned ? 'block' : 'hidden group-hover:block'}`}
            style={{ color: 'var(--color-muted)' }}
          >
            v2.0.0
          </p>
        </div>
      </aside>
    </div>
  )
}
