import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Truck, Loader2, Mail } from 'lucide-react'

const EMAIL_STORAGE_KEY = 'epiguard_logistique_email'
const DEFAULT_EMAIL = 'logistique@hopital.local'

export default function ProposerCommandeModal({ open, stock, type, onClose, onSubmit }) {
  const [email, setEmail] = useState(DEFAULT_EMAIL)
  const [quantite, setQuantite] = useState(10)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !stock) return
    const saved = localStorage.getItem(EMAIL_STORAGE_KEY)
    setEmail(saved || DEFAULT_EMAIL)
    const max = stock.quantite_maximale || stock.quantite_minimum * 3 || 100
    const actuelle = stock.quantite_actuelle ?? 0
    const suggested = Math.max(max - actuelle, stock.quantite_minimum || 10, 10)
    setQuantite(suggested)
    setNotes('')
  }, [open, stock])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!stock || loading) return
    setLoading(true)
    try {
      localStorage.setItem(EMAIL_STORAGE_KEY, email.trim())
      await onSubmit({
        stock,
        type,
        quantite: Number(quantite),
        email_destinataire: email.trim(),
        notes: notes.trim(),
      })
      onClose()
    } catch {
      // parent handles toast
    } finally {
      setLoading(false)
    }
  }

  const urgent = type === 'urgence'

  return (
    <AnimatePresence>
      {open && stock && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            className="panel-card w-full max-w-md p-5"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display font-semibold text-primary">
                  {urgent ? 'Proposition urgente' : 'Proposition planifiée'}
                </h2>
                <p className="text-xs text-on-surface-variant mt-1">{stock.nom}</p>
              </div>
              <button type="button" onClick={onClose} className="btn-ghost !w-10 !h-10 !p-0">
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-on-surface-variant mb-4 panel-card-low p-2">
              StockAlertBot enverra une notification au responsable logistique.
              La commande ne sera exécutée qu&apos;après validation dans{' '}
              <strong className="text-primary">Validations</strong>.
            </p>

            <form onSubmit={handleSubmit} className="space-y-3">
              <label className="block text-xs label-caps text-on-surface-variant">
                Email du responsable
                <div className="relative mt-1">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
                  <input
                    type="email"
                    required
                    className="w-full pl-9 pr-3 py-2 bg-surface-container-high border border-outline-variant rounded-tactical text-sm"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="logistique@hopital.local"
                  />
                </div>
              </label>

              <label className="block text-xs label-caps text-on-surface-variant">
                Quantité ({stock.unite || 'unités'})
                <input
                  type="number"
                  required
                  min={1}
                  className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm data-mono"
                  value={quantite}
                  onChange={(e) => setQuantite(e.target.value)}
                />
              </label>

              <label className="block text-xs label-caps text-on-surface-variant">
                Notes (optionnel)
                <textarea
                  rows={2}
                  className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contexte, urgence particulière…"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className={`w-full flex items-center justify-center gap-2 !py-3 ${
                  urgent ? 'btn-danger' : 'btn-warning-outline'
                }`}
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Truck size={18} />
                )}
                Envoyer la proposition
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
