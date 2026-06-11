import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Search, ShieldAlert, Loader2 } from 'lucide-react'
import { declarerOutbreak, verifierDeclaration, activerDeclaration } from '../../services/api'
import { useOutbreak } from '../../context/OutbreakContext'
import { useEpiGuard } from '../../context/EpiGuardContext'

const PATHOGENS = ['Ebola', 'Mpox', 'Choléra', 'Dengue']

export default function DeclareOutbreakModal({ open, onClose }) {
  const { showToast } = useEpiGuard()
  const { refreshOutbreaks } = useOutbreak()
  const [form, setForm] = useState({
    pathogene: 'Ebola',
    pays: 'République du Congo',
    region: '',
    ville: '',
    site_name: '',
    notes: '',
  })
  const [step, setStep] = useState('form')
  const [declaration, setDeclaration] = useState(null)
  const [analyse, setAnalyse] = useState(null)
  const [loading, setLoading] = useState(false)

  const reset = () => {
    setStep('form')
    setDeclaration(null)
    setAnalyse(null)
    setLoading(false)
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleChange = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.ville.trim()) {
      showToast('Indiquez au minimum la ville')
      return
    }
    setLoading(true)
    try {
      const result = await declarerOutbreak({
        ...form,
        declared_by: 'Utilisateur',
      })
      const decl = result.declaration
      setDeclaration(decl)
      setStep('verifying')
      const verif = await verifierDeclaration(decl.id_declaration)
      setDeclaration(verif.declaration)
      setAnalyse(verif.analyse)
      setStep('verdict')
    } catch (err) {
      console.error(err)
      showToast('Échec de la déclaration')
      setStep('form')
    } finally {
      setLoading(false)
    }
  }

  const handleActivate = async () => {
    if (!declaration?.id_declaration) return
    setLoading(true)
    try {
      await activerDeclaration(declaration.id_declaration)
      showToast('Épidémie activée')
      await refreshOutbreaks?.()
      handleClose()
    } catch (err) {
      console.error(err)
      showToast('Activation refusée — vérifiez le verdict')
    } finally {
      setLoading(false)
    }
  }

  const verdict = declaration?.statut_validation || analyse?.statut_validation
  const canActivate = ['confirmee', 'incertaine'].includes(verdict)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="declare-outbreak-title"
            className="panel-card w-full max-w-lg max-h-[90vh] overflow-y-auto p-5"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert size={20} className="text-primary" />
                <h2 id="declare-outbreak-title" className="font-display font-semibold text-primary">
                  Déclarer une épidémie
                </h2>
              </div>
              <button type="button" onClick={handleClose} className="btn-ghost !w-10 !h-10 !p-0">
                <X size={18} />
              </button>
            </div>

            {step === 'form' && (
              <form onSubmit={handleSubmit} className="space-y-3">
                <label className="block text-xs label-caps text-on-surface-variant">
                  Pathogène
                  <select
                    className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                    value={form.pathogene}
                    onChange={(e) => handleChange('pathogene', e.target.value)}
                  >
                    {PATHOGENS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs label-caps text-on-surface-variant">
                  Pays
                  <input
                    className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                    value={form.pays}
                    onChange={(e) => handleChange('pays', e.target.value)}
                  />
                </label>
                <label className="block text-xs label-caps text-on-surface-variant">
                  Région
                  <input
                    className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                    value={form.region}
                    onChange={(e) => handleChange('region', e.target.value)}
                  />
                </label>
                <label className="block text-xs label-caps text-on-surface-variant">
                  Ville *
                  <input
                    required
                    className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                    value={form.ville}
                    onChange={(e) => handleChange('ville', e.target.value)}
                  />
                </label>
                <label className="block text-xs label-caps text-on-surface-variant">
                  Site / hôpital
                  <input
                    className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                    value={form.site_name}
                    onChange={(e) => handleChange('site_name', e.target.value)}
                  />
                </label>
                <label className="block text-xs label-caps text-on-surface-variant">
                  Notes
                  <textarea
                    rows={2}
                    className="mt-1 w-full bg-surface-container-high border border-outline-variant rounded-tactical px-3 py-2 text-sm"
                    value={form.notes}
                    onChange={(e) => handleChange('notes', e.target.value)}
                  />
                </label>
                <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2" disabled={loading}>
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
                  Vérifier sur le web
                </button>
              </form>
            )}

            {(step === 'verifying' || (step === 'verdict' && loading)) && (
              <div className="flex flex-col items-center py-8 gap-3">
                <Loader2 size={32} className="animate-spin text-primary" />
                <p className="text-sm text-on-surface-variant">
                  OutbreakValidator analyse les sources web…
                </p>
              </div>
            )}

            {step === 'verdict' && !loading && declaration && (
              <div className="space-y-4">
                <div
                  className={`p-3 rounded-tactical border text-sm ${
                    verdict === 'confirmee'
                      ? 'border-success/40 bg-success/10 text-success'
                      : verdict === 'rejetee'
                        ? 'border-error/40 bg-error-container/20 text-error'
                        : 'border-tertiary/40 bg-tertiary-container/20 text-tertiary'
                  }`}
                >
                  <p className="font-semibold label-caps text-[11px] mb-1">
                    Verdict : {verdict}
                    {declaration.score_confiance ? ` — ${declaration.score_confiance}%` : ''}
                  </p>
                  <p>{declaration.verdict_message || analyse?.verdict_message}</p>
                </div>

                {declaration.elements_trouves?.length > 0 && (
                  <ul className="text-xs text-on-surface-variant space-y-1 list-disc pl-4">
                    {declaration.elements_trouves.slice(0, 4).map((el, i) => (
                      <li key={i}>{el}</li>
                    ))}
                  </ul>
                )}

                {declaration.recommandation && (
                  <p className="data-mono text-[10px] text-outline">
                    Recommandation : {declaration.recommandation}
                  </p>
                )}

                <div className="flex gap-2">
                  {canActivate ? (
                    <button
                      type="button"
                      className="btn-primary flex-1"
                      onClick={handleActivate}
                    >
                      Activer la surveillance
                    </button>
                  ) : (
                    <p className="text-xs text-on-surface-variant flex-1">
                      Aucun signal crédible — vous pouvez reformuler la déclaration ou investiguer localement.
                    </p>
                  )}
                  <button type="button" className="btn-ghost flex-1" onClick={handleClose}>
                    Fermer
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
