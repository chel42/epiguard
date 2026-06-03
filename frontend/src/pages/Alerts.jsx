import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import { getAlertes, marquerAlerteTraitee } from '../services/api'
import { useEpiGuard } from '../context/EpiGuardContext'
import AlertCard from '../components/alerts/AlertCard'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import EmptyState from '../components/shared/EmptyState'

const PRIORITIES = ['Toutes', 'URGENTE', 'HAUTE', 'MOYENNE']

export default function Alerts() {
  const [alertes, setAlertes] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('Toutes')
  const { refreshDashboard } = useEpiGuard()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAlertes()
      setAlertes(data.alertes || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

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

  const filtered =
    filter === 'Toutes'
      ? alertes
      : alertes.filter((a) => (a.priorite || '').toUpperCase() === filter)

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
            {alertes.length > 0 && (
              <span className="bg-error-container text-error label-caps text-[10px] px-2 py-0.5 rounded-tactical">
                {alertes.length}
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
          title="Aucune alerte active"
          description="Toutes les alertes ont été traitées."
        />
      ) : (
        <div className="px-4 lg:px-margin-desktop space-y-3">
          {filtered.map((a) => (
            <AlertCard key={a.id_alerte} alerte={a} onTraiter={handleTraiter} />
          ))}
        </div>
      )}
    </motion.div>
  )
}
