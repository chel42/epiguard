import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Shield, LayoutDashboard, MessageCircle, Package, AlertTriangle, X } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'
import { useOutbreak } from '../../context/OutbreakContext'
import AgentControlPanel from './AgentControlPanel'

const tabs = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/stocks', label: 'Stocks', icon: Package },
  { to: '/alertes', label: 'Alertes', icon: AlertTriangle },
]

export default function NavDrawer({ open, onClose }) {
  const { alertesCount, apiConnected } = useEpiGuard()
  const { outbreaks, activeOutbreak, switchOutbreak } = useOutbreak()
  const siteLabel = activeOutbreak?.site_name && activeOutbreak?.ville
    ? `${activeOutbreak.site_name} — ${activeOutbreak.ville}`
    : 'Site non configuré'
  const touchStart = useRef(null)

  useEffect(() => {
    if (open) document.body.classList.add('nav-drawer-open')
    else document.body.classList.remove('nav-drawer-open')
    return () => document.body.classList.remove('nav-drawer-open')
  }, [open])

  const handleTouchStart = (e) => {
    touchStart.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e) => {
    if (touchStart.current == null) return
    const dx = e.changedTouches[0].clientX - touchStart.current
    if (dx < -60) onClose()
    touchStart.current = null
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="nav-drawer-panel fixed left-0 top-0 bottom-0 z-[70] flex flex-col border-r lg:hidden"
            style={{
              backgroundColor: 'var(--color-bg)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="p-4 border-b flex items-start justify-between" style={{ borderColor: 'var(--color-border)' }}>
              <div>
                <div className="flex items-center gap-2">
                  <Shield size={22} className="text-[var(--color-primary)]" />
                  <span className="font-display font-bold text-white uppercase">EpiGuard</span>
                </div>
                <p className="text-[13px] mt-2" style={{ color: 'var(--color-muted)' }}>
                  {siteLabel}
                </p>
                {outbreaks.length > 1 && (
                  <select
                    className="mt-2 w-full text-[12px] rounded-tactical px-2 py-1.5 border bg-surface-container"
                    style={{ borderColor: 'var(--color-border)', color: 'var(--color-on-surface)' }}
                    value={activeOutbreak?.id_outbreak || ''}
                    onChange={(e) => switchOutbreak(e.target.value)}
                    aria-label="Changer d'épidémie"
                  >
                    {outbreaks.map((ob) => (
                      <option key={ob.id_outbreak} value={ob.id_outbreak}>
                        {ob.pathogene} — {ob.ville}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <button type="button" onClick={onClose} className="min-h-touch min-w-touch flex items-center justify-center text-on-surface-variant">
                <X size={22} />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin">
              {tabs.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-4 min-h-touch px-4 rounded-tactical border-l-4 transition-all duration-200 ${
                      isActive
                        ? 'bg-primary-container text-on-primary-container border-[var(--color-primary)]'
                        : 'text-on-surface-variant border-transparent hover:bg-surface-container-high'
                    }`
                  }
                >
                  <Icon size={22} />
                  <span className="label-caps">{label}</span>
                  {label === 'Alertes' && alertesCount > 0 && (
                    <span className="ml-auto bg-error-container text-error text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                      {alertesCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--color-border)' }}>
              <AgentControlPanel expanded />
              <div className="flex items-center justify-between text-[10px] font-mono" style={{ color: 'var(--color-muted)' }}>
                <span className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${apiConnected ? 'bg-success' : 'bg-error'}`} />
                  {apiConnected ? 'API connectée' : 'API déconnectée'}
                </span>
                <span>v2.0.0</span>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
