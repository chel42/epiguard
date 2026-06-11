import { createContext, useContext, useMemo, useState, useCallback } from 'react'
import { useDashboard } from '../hooks/useDashboard'
import { useAgentFeed } from '../hooks/useAgentFeed'
import { useValidations } from '../hooks/useValidations'
import { useOutbreak } from './OutbreakContext'
import Toast from '../components/shared/Toast'

const EpiGuardContext = createContext(null)

export function EpiGuardProvider({ children }) {
  const [toast, setToast] = useState({ message: '', visible: false })
  const { outbreakId, activeOutbreak } = useOutbreak()

  const showToast = useCallback((message) => {
    setToast({ message, visible: true })
    setTimeout(() => setToast({ message: '', visible: false }), 3000)
  }, [])

  const onReconnected = useCallback(() => {
    showToast('Connexion API rétablie')
  }, [showToast])

  const dashboard = useDashboard(30000, onReconnected, outbreakId)
  const agentFeed = useAgentFeed(20000, outbreakId)
  const validations = useValidations(30000, outbreakId)

  const value = useMemo(
    () => ({
      dashboard: dashboard.data,
      dashboardLoading: dashboard.loading,
      dashboardError: dashboard.error,
      refreshDashboard: dashboard.refresh,
      apiConnected: dashboard.apiConnected,
      isDemo: dashboard.isDemo,
      alertesCount: dashboard.data?.alertes_actives ?? 0,
      validationsCount: validations.count,
      validationsData: validations.data,
      activeOutbreak,
      outbreakId,
      showToast,
      feedItems: agentFeed.feedItems,
      feedHasActivity: agentFeed.hasActivity,
      addFeedItem: agentFeed.addFeedItem,
      refreshFeed: agentFeed.refresh,
      refreshValidations: validations.refresh,
    }),
    [dashboard, showToast, agentFeed, validations, activeOutbreak, outbreakId],
  )

  return (
    <EpiGuardContext.Provider value={value}>
      {children}
      <Toast message={toast.message} visible={toast.visible} variant="success" />
    </EpiGuardContext.Provider>
  )
}

export function useEpiGuard() {
  const ctx = useContext(EpiGuardContext)
  if (!ctx) throw new Error('useEpiGuard must be used within EpiGuardProvider')
  return ctx
}
