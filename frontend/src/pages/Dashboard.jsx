import { Users, UserCheck, Package, Bell, RefreshCw } from 'lucide-react'
import { useEpiGuard } from '../context/EpiGuardContext'
import StatCard from '../components/dashboard/StatCard'
import EpiMap from '../components/dashboard/EpiMap'
import MapLegend from '../components/dashboard/MapLegend'
import AgentFeed from '../components/dashboard/AgentFeed'
import PredictionChart from '../components/dashboard/PredictionChart'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import { DEMO_TRENDS } from '../constants/demoData'

export default function Dashboard() {
  const { dashboard, dashboardLoading, refreshDashboard, apiConnected, isDemo } = useEpiGuard()
  const d = dashboard || {}

  const statCards = (
    <>
      <StatCard
        icon={Users}
        label="Patients actifs"
        value={d.patients_actifs ?? 0}
        trend={DEMO_TRENDS.patients_actifs}
        color={d.patients_actifs > 5 ? 'red' : d.patients_actifs > 0 ? 'orange' : 'green'}
        critical={d.patients_actifs > 5}
        to="/chat"
      />
      <StatCard
        icon={UserCheck}
        label="Contacts suivis"
        value={d.contacts_surveillance ?? 0}
        trend={DEMO_TRENDS.contacts_surveillance}
        color="blue"
        to="/chat"
      />
      <StatCard
        icon={Package}
        label="Stocks critiques"
        value={d.stocks_critiques ?? 0}
        trend={DEMO_TRENDS.stocks_critiques}
        color={d.stocks_critiques > 0 ? 'red' : 'green'}
        critical={d.stocks_critiques > 2}
        to="/stocks"
      />
      <StatCard
        icon={Bell}
        label="Alertes actives"
        value={d.alertes_actives ?? 0}
        trend={DEMO_TRENDS.alertes_actives}
        color={d.alertes_actives > 0 ? 'red' : 'green'}
        critical={d.alertes_actives > 0}
        to="/alertes"
      />
    </>
  )

  return (
    <div className="page-canvas">
      {dashboardLoading && !dashboard ? (
        <div className="flex justify-center items-center flex-1">
          <LoadingSpinner size={36} />
        </div>
      ) : (
        <>
          <div className="md:hidden flex-1 overflow-y-auto scrollbar-thin space-y-3 min-h-0">
            <div className="grid grid-cols-2 gap-3">{statCards}</div>
            <div className="war-room-panel war-room-map-host war-room-map-host--mobile">
              <div className="war-room-map-row">
                <div className="war-room-map-box">
                  <EpiMap className="h-full w-full rounded-panel" apiUnavailable={false} />
                </div>
                <MapLegend className="epimap-legend--mobile" />
              </div>
            </div>
            <div className="war-room-panel min-h-[260px]">
              <AgentFeed className="h-full border-0 rounded-panel" />
            </div>
            <div className="war-room-panel">
              <PredictionChart />
            </div>
            {isDemo && (
              <p className="text-center text-[11px]" style={{ color: 'var(--color-muted)' }}>
                Mode démo — Connecter l&apos;API pour les données réelles
              </p>
            )}
          </div>

          <div className="hidden md:flex flex-1 flex-col min-h-0 gap-2">
            <div className="war-room-desktop min-h-0">
            <div className="war-room-top">
              <section className="war-room-panel war-room-map-host">
                <div className="war-room-map-row">
                  <div className="war-room-map-box">
                    <EpiMap className="h-full w-full rounded-panel" apiUnavailable={false} />
                  </div>
                  <MapLegend />
                </div>
              </section>
              <section className="war-room-panel war-room-feed">
                <AgentFeed className="h-full min-h-0 rounded-panel border-0" />
              </section>
            </div>

            <div className="war-room-bottom">
              <div className="war-room-bottom-stats">
                <StatCard
                  label="Patients actifs"
                  value={d.patients_actifs ?? 0}
                  trend={DEMO_TRENDS.patients_actifs}
                  color={d.patients_actifs > 5 ? 'red' : 'orange'}
                  critical={d.patients_actifs > 5}
                  to="/chat"
                  compact
                />
                <StatCard
                  label="Contacts suivis"
                  value={d.contacts_surveillance ?? 0}
                  trend={DEMO_TRENDS.contacts_surveillance}
                  color="blue"
                  to="/chat"
                  compact
                />
                <StatCard
                  label="Stocks critiques"
                  value={d.stocks_critiques ?? 0}
                  trend={DEMO_TRENDS.stocks_critiques}
                  color={d.stocks_critiques > 0 ? 'red' : 'green'}
                  critical={d.stocks_critiques > 2}
                  to="/stocks"
                  compact
                />
                <StatCard
                  label="Alertes actives"
                  value={d.alertes_actives ?? 0}
                  trend={DEMO_TRENDS.alertes_actives}
                  color={d.alertes_actives > 0 ? 'red' : 'green'}
                  critical={d.alertes_actives > 0}
                  to="/alertes"
                  compact
                />
              </div>
              <div className="war-room-bottom-chart">
                <PredictionChart compact />
              </div>
            </div>
            </div>

            {isDemo && (
              <p className="text-center text-[11px] shrink-0" style={{ color: 'var(--color-muted)' }}>
                Mode démo — Connecter l&apos;API pour les données réelles
              </p>
            )}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={refreshDashboard}
        className="md:hidden fixed bottom-4 right-4 z-20 min-h-touch min-w-touch rounded-full bg-primary-container text-on-primary-container border border-primary/40 flex items-center justify-center shadow-lg"
        aria-label="Actualiser"
      >
        <RefreshCw size={20} />
      </button>
    </div>
  )
}
