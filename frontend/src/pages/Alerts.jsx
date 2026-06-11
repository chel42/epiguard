import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { filterAlertesByPriority } from '../utils/alertPriority'
import { motion } from 'framer-motion'
import { RefreshCw, ClipboardCheck } from 'lucide-react'
import {
  getAlertes,
  marquerAlerteTraitee,
  approuverCommande,
  refuserCommande,
} from '../services/api'
import { useEpiGuard } from '../context/EpiGuardContext'
import AlertCard from '../components/alerts/AlertCard'
import RefuseCommandeModal from '../components/validations/RefuseCommandeModal'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import EmptyState from '../components/shared/EmptyState'

const PRIORITIES = ['Toutes', 'URGENTE', 'HAUTE', 'MOYENNE']

export default function Alerts() {
  const [alertes, setAlertes] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('Toutes')
  const [validationBusy, setValidationBusy] = useState(null)
  const [refuseTarget, setRefuseTarget] = useState(null)
  const {
    refreshDashboard,
    alertesCount,
    validationsCount,
    showToast,
    refreshFeed,
    refreshValidations,
  } = useEpiGuard()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { _: Date.now() }
      if (filter !== 'Toutes') params.priorite = filter
      const data = await getAlertes(params)
      setAlertes(data.alertes || [])
      if (filter === 'Toutes') {
        await refreshDashboard()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [filter, refreshDashboard])

  useEffect(() => {
    load()
  }, [load])

  const handleTraiter = async (id) => {
    try {
      await marquerAlerteTraitee(id)
      await load()
      refreshDashboard()
    } catch (e) {
      console.error(e)
    }
  }

  const handleApprouver = async (idCommande) => {
    setValidationBusy(idCommande)
    try {
      await approuverCommande(idCommande)
      showToast('Commande approuvée')
      refreshFeed?.()
      refreshValidations?.()
      refreshDashboard()
      await load()
    } catch (e) {
      console.error(e)
      showToast('Échec de l\'approbation')
    } finally {
      setValidationBusy(null)
    }
  }

  const handleRefuseFromAlert = (idCommande, alerte) => {
    setRefuseTarget({
      id_commande: idCommande,
      stock_nom: alerte.message,
      quantite: alerte.meta?.quantite,
      unite: 'unités',
    })
  }

  const handleRefuseConfirm = async (id, reason) => {
    setValidationBusy(id)
    try {
      await refuserCommande(id, reason)
      showToast('Commande refusée')
      refreshValidations?.()
      await load()
    } catch (e) {
      console.error(e)
      showToast('Échec du refus')
    } finally {
      setValidationBusy(null)
    }
  }

  const filtered = useMemo(
    () => filterAlertesByPriority(alertes, filter),
    [alertes, filter],
  )

  const validationAlerts = alertes.filter((a) => a.type === 'validation_commande').length

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="pb-4 max-w-3xl lg:mx-auto w-full"
    >
      <div className="px-4 lg:px-margin-desktop py-4 flex items-center justify-between border-b border-outline-variant">
        <div>
          <h2 className="font-display text-headline-lg-mobile text-primary flex items-center gap-2">
            Alertes actives
            {(filter === 'Toutes' ? alertesCount || alertes.length : filtered.length) > 0 && (
              <span className="bg-error-container text-error label-caps text-[10px] px-2 py-0.5 rounded-tactical">
                {filter === 'Toutes' ? alertesCount || alertes.length : filtered.length}
              </span>
            )}
          </h2>
          <p className="label-caps text-on-surface-variant mt-1">File prioritaire</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="btn-ghost !w-12 !px-0 flex items-center justify-center"
          aria-label="Actualiser"
        >
          <RefreshCw size={20} />
        </button>
      </div>

      {(validationsCount > 0 || validationAlerts > 0) && (
        <Link
          to="/validations"
          className="mx-4 lg:mx-margin-desktop mt-4 flex items-center gap-2 panel-card-low p-3 text-sm text-tertiary hover:border-tertiary/50 transition-colors"
        >
          <ClipboardCheck size={18} />
          <span>
            {validationsCount || validationAlerts} validation
            {(validationsCount || validationAlerts) > 1 ? 's' : ''} en attente
          </span>
        </Link>
      )}

      <div className="flex gap-2 overflow-x-auto px-4 lg:px-margin-desktop py-3 scrollbar-thin">
        {PRIORITIES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setFilter(p)}
            className={`chip-filter ${filter === p ? 'chip-filter-active' : 'chip-filter-inactive'}`}
          >
            {p}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <LoadingSpinner size={36} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="🔔"
          title={filter === 'Toutes' ? 'Aucune alerte active' : `Aucune alerte ${filter.toLowerCase()}`}
          description={
            filter === 'Toutes'
              ? 'Toutes les alertes ont été traitées.'
              : `Aucune alerte de priorité ${filter} pour le moment.`
          }
        />
      ) : (
        <div className="px-4 lg:px-margin-desktop space-y-3">
          {filtered.map((a) => (
            <AlertCard
              key={a.id_alerte}
              alerte={a}
              onTraiter={handleTraiter}
              onApprouverCommande={handleApprouver}
              onRefuserCommande={handleRefuseFromAlert}
              validationBusy={validationBusy}
            />
          ))}
        </div>
      )}

      <RefuseCommandeModal
        open={!!refuseTarget}
        commande={refuseTarget}
        onClose={() => setRefuseTarget(null)}
        onConfirm={handleRefuseConfirm}
      />
    </motion.div>
  )
}
