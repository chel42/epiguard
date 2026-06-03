import { Terminal, RefreshCw } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'

export default function TopBar({ title, onRefresh, showRefresh }) {
  const { online } = useEpiGuard()
  const now = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 lg:px-margin-desktop h-16 lg:h-20 w-full bg-surface border-b border-outline-variant">
      <div className="flex items-center gap-3 min-w-0">
        <Terminal className="text-primary flex-shrink-0 hidden sm:block" size={28} />
        <div className="min-w-0">
          <h2 className="font-display text-headline-lg-mobile lg:text-headline-md text-primary truncate">
            {title || 'Command Center'}
          </h2>
          <p className="label-caps text-on-surface-variant hidden md:block lg:hidden">
            EpiGuard
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 lg:gap-6 flex-shrink-0">
        <div className="flex items-center gap-2 bg-surface-container-low px-3 py-2 rounded-tactical border border-outline-variant">
          <span
            className={`w-2 h-2 rounded-full ${online ? 'bg-success sonar-effect text-success' : 'bg-error text-error'}`}
          />
          <span className="data-mono text-on-surface-variant uppercase hidden sm:inline">
            {online ? 'Système nominal' : 'Hors ligne'}
          </span>
        </div>
        <span className="data-mono text-on-surface-variant hidden md:inline">{now}</span>
        {showRefresh && onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-touch min-w-touch flex items-center justify-center rounded-tactical bg-surface-container-high border border-outline-variant text-primary hover:border-primary/50"
            aria-label="Actualiser"
          >
            <RefreshCw size={20} />
          </button>
        )}
      </div>
    </header>
  )
}
