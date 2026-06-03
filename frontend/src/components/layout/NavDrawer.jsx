import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Shield, LayoutDashboard, MessageCircle, Package, AlertTriangle, X } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'
import AgentControlPanel from './AgentControlPanel'

const tabs = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/stocks', label: 'Stocks', icon: Package },
  { to: '/alertes', label: 'Alertes', icon: AlertTriangle },
]

export default function NavDrawer({ open, onClose }) {
  const { alertesCount, apiConnected } = useEpiGuard()
  const touchStart = useRef(null)

  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => {
      document.body.style.overflow = ''
    }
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
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm lg:hidden"
            aria-label="Fermer le menu"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="fixed left-0 top-0 bottom-0 z-[70] w-[280px] flex flex-col border-r lg:hidden"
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
                  Hôpital Central — Brazzaville
                </p>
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
                <span>v1.0.0</span>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
