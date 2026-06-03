import { motion } from 'framer-motion'
import { Clock } from 'lucide-react'
import { stockLevelColor } from '../../utils/format'

const badgeStyles = {
  CRITIQUE: 'bg-error-container/30 text-error border border-error/40',
  FAIBLE: 'bg-tertiary-container/30 text-tertiary border border-tertiary/40',
  OK: 'bg-success/10 text-success border border-success/30',
}

export default function StockCard({ stock }) {
  const niveau = (stock.niveau_alerte || 'OK').toUpperCase()
  const qte = stock.quantite_actuelle ?? 0
  const max = stock.quantite_maximale || stock.quantite_minimum * 3 || 100
  const pct = Math.min(100, Math.round((qte / max) * 100))
  const colorKey = stockLevelColor(niveau)
  const barColor =
    colorKey === 'danger'
      ? 'bg-error'
      : colorKey === 'warning'
        ? 'bg-tertiary'
        : 'bg-success'

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`panel-card p-4 hover:border-primary/40 transition-colors ${
        niveau === 'CRITIQUE' && (stock.jours_restants ?? 99) < 3 ? 'animate-warning-glow' : ''
      }`}
    >
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-display font-semibold text-sm text-on-surface leading-tight">
          {stock.nom}
        </h3>
        <span
          className={`label-caps text-[10px] px-2 py-1 rounded-tactical ${badgeStyles[niveau] || badgeStyles.OK}`}
        >
          {niveau}
        </span>
      </div>
      <p className="data-mono text-xs text-on-surface-variant mb-3">
        {stock.categorie} • {stock.fournisseur}
      </p>
      <div className="h-1 bg-surface-container-lowest overflow-hidden mb-2">
        <motion.div
          className={`h-full ${barColor}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="data-mono text-on-surface">
          {qte} / {max} {stock.unite || 'unités'}
        </span>
        <span className="flex items-center gap-1 text-on-surface-variant data-mono text-xs">
          <Clock size={14} />
          {stock.jours_restants ?? '?'} jours
        </span>
      </div>
      {niveau === 'CRITIQUE' && (
        <button type="button" className="btn-danger w-full mt-4">
          Commander d&apos;urgence
        </button>
      )}
      {niveau === 'FAIBLE' && (
        <button type="button" className="btn-ghost w-full mt-4 border-tertiary/50 text-tertiary">
          Planifier commande
        </button>
      )}
    </motion.article>
  )
}
