import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { LayoutDashboard, MessageCircle, Package, Bell } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'

const tabs = [
  { to: '/', label: 'Bord', icon: LayoutDashboard, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/stocks', label: 'Stocks', icon: Package },
  { to: '/alertes', label: 'Alertes', icon: Bell },
]

export default function BottomNav() {
  const { alertesCount } = useEpiGuard()

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 h-16 bg-surface-container border-t border-outline-variant">
      <div className="h-full flex">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center gap-0.5 relative min-h-touch ${
                isActive ? 'text-primary' : 'text-on-surface-variant'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <motion.div whileTap={{ scale: 1.12 }}>
                  <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                </motion.div>
                <span className="text-[10px] font-mono font-bold uppercase">{label}</span>
                {label === 'Alertes' && alertesCount > 0 && (
                  <span className="absolute top-1 right-[calc(50%-18px)] min-w-[8px] h-2 bg-error rounded-full" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
