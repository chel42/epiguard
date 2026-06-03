import { Users, UserCheck, Package, Bell, RefreshCw } from 'lucide-react'
import { motion } from 'framer-motion'
import { useEpiGuard } from '../context/EpiGuardContext'
import StatCard from '../components/dashboard/StatCard'
import EpiMap from '../components/dashboard/EpiMap'
import AgentFeed from '../components/dashboard/AgentFeed'
import PredictionChart from '../components/dashboard/PredictionChart'
import LoadingSpinner from '../components/shared/LoadingSpinner'

export default function Dashboard() {
  const { dashboard, dashboardLoading, refreshDashboard, dashboardError } = useEpiGuard()
  const d = dashboard || {}

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col h-[calc(100dvh-4rem)] lg:h-[calc(100dvh-5rem)] overflow-hidden"
    >
      {dashboardError && (
        <p className="mx-4 mt-2 text-xs text-tertiary bg-surface-container border border-tertiary/30 px-3 py-2 rounded-tactical">
          {dashboardError}
        </p>
      )}

      {dashboardLoading && !dashboard ? (
        <div className="flex justify-center items-center flex-1">
          <LoadingSpinner size={36} />
        </div>
      ) : (
        <>
          {/* Mobile: stacked layout */}
          <div className="lg:hidden flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon={Users}
                label="Patients actifs"
                value={d.patients_actifs ?? 0}
                color={d.patients_actifs > 5 ? 'red' : d.patients_actifs > 0 ? 'orange' : 'green'}
                critical={d.patients_actifs > 5}
                to="/chat"
              />
              <StatCard
                icon={UserCheck}
                label="Contacts suivis"
                value={d.contacts_surveillance ?? 0}
                color="blue"
                to="/chat"
              />
              <StatCard
                icon={Package}
                label="Stocks critiques"
                value={d.stocks_critiques ?? 0}
                color={d.stocks_critiques > 0 ? 'red' : 'green'}
                critical={d.stocks_critiques > 2}
                to="/stocks"
              />
              <StatCard
                icon={Bell}
                label="Alertes actives"
                value={d.alertes_actives ?? 0}
                color={d.alertes_actives > 0 ? 'red' : 'green'}
                critical={d.alertes_actives > 0}
                to="/alertes"
              />
            </div>
            <EpiMap className="rounded-panel min-h-[240px]" />
            <AgentFeed />
            <PredictionChart />
            {d.derniere_mise_a_jour && (
              <p className="text-center data-mono text-[10px] text-outline">
                Sync : {new Date(d.derniere_mise_a_jour).toLocaleString('fr-FR')}
              </p>
            )}
          </div>

          {/* Desktop: War Room command center */}
          <div className="hidden lg:flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 flex overflow-hidden min-h-0">
              <section className="w-[65%] h-full relative border-r border-outline-variant">
                <EpiMap className="h-full rounded-none" />
              </section>
              <section className="w-[35%] h-full overflow-hidden">
                <AgentFeed className="h-full rounded-none border-0" />
              </section>
            </div>

            <div className="h-[300px] shrink-0 bg-surface-container-low border-t border-outline-variant grid grid-cols-12 overflow-hidden">
              <div className="col-span-5 p-6 border-r border-outline-variant grid grid-cols-2 gap-4">
                <StatCard
                  label="Patients actifs"
                  value={d.patients_actifs ?? 0}
                  color={d.patients_actifs > 5 ? 'red' : 'orange'}
                  critical={d.patients_actifs > 5}
                  to="/chat"
                  compact
                />
                <StatCard
                  label="Contacts suivis"
                  value={d.contacts_surveillance ?? 0}
                  color="blue"
                  to="/chat"
                  compact
                />
                <StatCard
                  label="Stocks critiques"
                  value={d.stocks_critiques ?? 0}
                  color={d.stocks_critiques > 0 ? 'red' : 'green'}
                  critical={d.stocks_critiques > 2}
                  to="/stocks"
                  compact
                />
                <StatCard
                  label="Alertes actives"
                  value={d.alertes_actives ?? 0}
                  color={d.alertes_actives > 0 ? 'red' : 'green'}
                  critical={d.alertes_actives > 0}
                  to="/alertes"
                  compact
                />
              </div>
              <div className="col-span-7 overflow-hidden">
                <PredictionChart compact />
              </div>
            </div>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={refreshDashboard}
        className="lg:hidden fixed bottom-20 right-4 z-20 min-h-touch min-w-touch rounded-full bg-primary-container text-on-primary-container border border-primary/40 shadow-glow flex items-center justify-center"
        aria-label="Actualiser le dashboard"
      >
        <RefreshCw size={20} />
      </button>
    </motion.div>
  )
}
