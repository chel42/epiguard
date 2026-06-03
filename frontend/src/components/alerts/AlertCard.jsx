import { motion } from 'framer-motion'
import AlertBadge from './AlertBadge'
import { formatRelativeTime } from '../../utils/format'

export default function AlertCard({ alerte, onTraiter }) {
  const urgent = (alerte.priorite || '').toUpperCase() === 'URGENTE'

  return (
    <motion.article
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`panel-card p-4 flex gap-3 min-h-touch hover:border-primary/40 ${
        urgent ? 'animate-warning-glow' : ''
      }`}
    >
      <AlertBadge priorite={alerte.priorite} />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-on-surface leading-snug">{alerte.message}</p>
        <p className="data-mono text-xs text-on-surface-variant mt-1">
          {alerte.agent_source} • {alerte.destinataire}
        </p>
        <p className="data-mono text-[10px] text-outline mt-1">
          {formatRelativeTime(alerte.date_alerte)}
        </p>
        {onTraiter && (
          <button
            type="button"
            onClick={() => onTraiter(alerte.id_alerte)}
            className="mt-3 btn-ghost !h-10 !min-h-[40px] text-xs"
          >
            Marquer comme traitée
          </button>
        )}
      </div>
    </motion.article>
  )
}
