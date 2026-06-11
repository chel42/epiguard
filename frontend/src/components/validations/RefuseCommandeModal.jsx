import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'

export default function RefuseCommandeModal({ open, commande, onClose, onConfirm }) {
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)

  const handleConfirm = async () => {
    if (!commande || loading) return
    setLoading(true)
    try {
      await onConfirm(commande.id_commande, reason.trim())
      setReason('')
      onClose()
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {open && commande && (
        <motion.div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            className="panel-card w-full max-w-sm p-5"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold text-error">Refuser la commande</h3>
              <button type="button" onClick={onClose} className="btn-ghost !w-10 !h-10 !p-0">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-on-surface-variant mb-3">
              {commande.stock_nom} — {commande.quantite} {commande.unite}
            </p>
            <label className="block text-xs label-caps text-on-surface-variant mb-4">
              Motif (optionnel)
              <textarea
                rows={3}
                className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Budget, stock déjà commandé…"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={onClose}>
                Annuler
              </button>
              <button
                type="button"
                className="btn-danger flex-1"
                disabled={loading}
                onClick={handleConfirm}
              >
                Confirmer le refus
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
