import { useState } from 'react'
import { Shield, Menu, Plus, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import DeclareOutbreakModal from '../outbreak/DeclareOutbreakModal'
import { useLocation } from 'react-router-dom'
import { useEpiGuard } from '../../context/EpiGuardContext'
import { useOutbreak } from '../../context/OutbreakContext'

const PAGE_COMMANDS = {
  '/': 'COMMAND CENTER',
  '/chat': 'INTERFACE CHAT',
  '/stocks': 'STOCKS MÉDICAUX',
  '/alertes': 'ALERTES ACTIVES',
  '/validations': 'VALIDATIONS',
}

export default function TopBar({ onMenuClick }) {
  const [declareOpen, setDeclareOpen] = useState(false)
  const { pathname } = useLocation()
  const { apiConnected, validationsCount } = useEpiGuard()
  const { outbreaks, activeOutbreak, switchOutbreak } = useOutbreak()
  const pageCommand = PAGE_COMMANDS[pathname] || 'EPIGUARD'

  const ob = activeOutbreak || {}
  const siteLabel = ob.site_name && ob.ville
    ? `${ob.site_name} — ${ob.ville}`
    : 'Site non configuré'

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
          className="hidden md:block text-[13px] whitespace-nowrap truncate max-w-[200px] lg:max-w-none"
          style={{ color: 'var(--color-muted)', fontFamily: 'Inter, sans-serif' }}
          title={siteLabel}
        >
          {siteLabel}
        </span>
      </div>

      <div className="flex-1 text-center min-w-0 px-1 md:px-2">
        <h1 className="font-mono text-[10px] sm:text-sm uppercase tracking-wider text-on-surface truncate">
          <span className="text-[var(--color-primary)] mr-0.5">&gt;</span>
          {pageCommand}
        </h1>
      </div>

      <div className="header-right">
        <button
          type="button"
          onClick={() => setDeclareOpen(true)}
          className="flex items-center gap-1 btn-ghost !h-8 !min-h-0 !px-2 text-[10px]"
          title="Déclarer une épidémie"
        >
          <Plus size={14} />
          <span className="hidden sm:inline">Déclarer</span>
        </button>
        <Link
          to="/validations"
          className="relative flex items-center gap-1 btn-ghost !h-8 !min-h-0 !px-2 text-[10px]"
          title="Validations en attente"
        >
          <ClipboardCheck size={14} />
          <span className="hidden sm:inline">Validations</span>
          {validationsCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center bg-tertiary text-on-tertiary-container text-[9px] font-mono font-bold rounded-full">
              {validationsCount}
            </span>
          )}
        </Link>
        {outbreaks.length > 0 && (
          <select
            className="header-outbreak-select"
            value={activeOutbreak?.id_outbreak || ''}
            onChange={(e) => switchOutbreak(e.target.value)}
            aria-label="Sélectionner l'épidémie active"
            title="Épidémie surveillée"
          >
            {outbreaks.map((item) => (
              <option key={item.id_outbreak} value={item.id_outbreak}>
                {item.pathogene} — {item.ville}
              </option>
            ))}
          </select>
        )}

        <div
          className="flex items-center gap-2"
          title={apiConnected ? 'API connectée' : 'API déconnectée'}
        >
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              apiConnected ? 'bg-success' : 'bg-[var(--color-error)]'
            }`}
          />
          <span
            className="hidden sm:inline font-mono text-[10px] uppercase"
            style={{ color: apiConnected ? 'var(--color-success)' : 'var(--color-error)' }}
          >
            {apiConnected ? 'Live' : 'Offline'}
          </span>
        </div>
      </div>
      <DeclareOutbreakModal open={declareOpen} onClose={() => setDeclareOpen(false)} />
    </header>
  )
}
