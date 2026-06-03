import { useEffect, useState } from 'react'
import { Shield, Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useEpiGuard } from '../../context/EpiGuardContext'

const PAGE_COMMANDS = {
  '/': 'COMMAND CENTER',
  '/chat': 'INTERFACE CHAT',
  '/stocks': 'STOCKS MÉDICAUX',
  '/alertes': 'ALERTES ACTIVES',
}

export default function TopBar({ onMenuClick }) {
  const { pathname } = useLocation()
  const { apiConnected } = useEpiGuard()
  const pageCommand = PAGE_COMMANDS[pathname] || 'EPIGUARD'
  const [time, setTime] = useState(() => formatClock())

  useEffect(() => {
    const id = setInterval(() => setTime(formatClock()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <header className="header-bar">
      <div className="header-left">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden min-h-touch min-w-touch flex items-center justify-center text-on-surface -ml-1"
          aria-label="Menu"
        >
          <Menu size={20} />
        </button>

        <Shield size={18} className="text-[var(--color-primary)] flex-shrink-0" />
        <span className="font-display font-bold text-[15px] text-white whitespace-nowrap">
          EPIGUARD
        </span>
        <span
          className="hidden md:block w-px h-5 flex-shrink-0"
          style={{ backgroundColor: 'var(--color-border)' }}
        />
        <span
          className="hidden md:block text-[13px] whitespace-nowrap"
          style={{ color: 'var(--color-muted)', fontFamily: 'Inter, sans-serif' }}
        >
          Hôpital Central — Brazzaville
        </span>
      </div>

      <div className="flex-1 text-center min-w-0 px-1 md:px-2">
        <h1 className="font-mono text-[10px] sm:text-sm uppercase tracking-wider text-on-surface truncate">
          <span className="text-[var(--color-primary)] mr-0.5">&gt;</span>
          {pageCommand}
        </h1>
      </div>

      <div className="header-right">
        <div
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-tactical border"
          style={{ backgroundColor: 'var(--color-error-bg)', borderColor: 'rgba(239,68,68,0.3)' }}
        >
          <span className="w-2 h-2 rounded-full bg-[var(--color-error)] sonar-effect text-[var(--color-error)]" />
          <span
            className="font-mono text-[11px] font-bold uppercase whitespace-nowrap"
            style={{ color: 'var(--color-error)' }}
          >
            Ebola actif
          </span>
        </div>

        <span
          className="hidden sm:block w-px h-5"
          style={{ backgroundColor: 'var(--color-border)' }}
        />

        <div
          className="flex items-center gap-2"
          title={apiConnected ? 'API connectée' : 'API déconnectée'}
        >
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              apiConnected ? 'bg-success' : 'bg-[var(--color-error)]'
            }`}
          />
          <span className="font-mono text-[13px] text-white tabular-nums whitespace-nowrap">
            {time}
          </span>
        </div>
      </div>
    </header>
  )
}

function formatClock() {
  return new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}
