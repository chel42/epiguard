import { createContext, useContext, useMemo } from 'react'
import { useDashboard } from '../hooks/useDashboard'

const EpiGuardContext = createContext(null)

export function EpiGuardProvider({ children }) {
  const dashboard = useDashboard(30000)

  const value = useMemo(
    () => ({
      dashboard: dashboard.data,
      dashboardLoading: dashboard.loading,
      dashboardError: dashboard.error,
      refreshDashboard: dashboard.refresh,
      online: dashboard.online,
      alertesCount: dashboard.data?.alertes_actives ?? 0,
    }),
    [dashboard],
  )

  return (
    <EpiGuardContext.Provider value={value}>{children}</EpiGuardContext.Provider>
  )
}

export function useEpiGuard() {
  const ctx = useContext(EpiGuardContext)
  if (!ctx) throw new Error('useEpiGuard must be used within EpiGuardProvider')
  return ctx
}
