import { NavLink } from 'react-router-dom'
import { LayoutDashboard, MessageCircle, Package, AlertTriangle } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'

const tabs = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/stocks', label: 'Stocks', icon: Package },
  { to: '/alertes', label: 'Alertes', icon: AlertTriangle },
]

export default function Sidebar() {
  const { alertesCount } = useEpiGuard()

  return (
    <aside className="hidden lg:flex fixed left-0 top-0 h-full w-64 z-40 flex-col bg-surface-container border-r border-outline-variant">
      <div className="p-6 border-b border-outline-variant">
        <h1 className="font-display text-2xl font-bold text-primary tracking-tighter uppercase">
          EpiGuard
        </h1>
        <p className="label-caps text-on-surface-variant mt-2">Central Africa Hub</p>
      </div>

      <nav className="flex-1 px-3 py-6 space-y-1">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `nav-item flex items-center gap-4 min-h-touch px-4 rounded-tactical transition-all border-l-4 ${
                isActive
                  ? 'bg-primary-container text-on-primary-container border-primary'
                  : 'text-on-surface-variant border-transparent hover:bg-surface-container-high'
              }`
            }
          >
            <Icon size={22} strokeWidth={2} />
            <span className="label-caps">{label}</span>
            {label === 'Alertes' && alertesCount > 0 && (
              <span className="ml-auto bg-error-container text-error text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                {alertesCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-outline-variant">
        <button type="button" className="btn-danger w-full">
          Déployer l&apos;unité
        </button>
      </div>
    </aside>
  )
}
