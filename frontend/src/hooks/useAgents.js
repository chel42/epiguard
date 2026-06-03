import { useState, useEffect, useCallback } from 'react'
import { getAgents, toggleAgent } from '../services/api'

const DEFAULT_AGENTS = [
  { id: 'triage', name: 'TriageBot', icon: 'stethoscope', color: '#EF4444', status: 'idle', action: 'En attente', tasksToday: 0, enabled: true },
  { id: 'contact', name: 'ContactTracer', icon: 'map-pin', color: '#10B981', status: 'idle', action: 'Surveillance contacts', tasksToday: 0, enabled: true },
  { id: 'stock', name: 'StockAlert', icon: 'package', color: '#F59E0B', status: 'idle', action: 'Prêt', tasksToday: 0, enabled: true },
  { id: 'report', name: 'ReportBot', icon: 'file-text', color: '#3B82F6', status: 'idle', action: 'Rapport J disponible', tasksToday: 0, enabled: true },
]

export function useAgents(refreshMs = 8000) {
  const [agents, setAgents] = useState(DEFAULT_AGENTS)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const data = await getAgents()
      if (data.agents?.length) {
        setAgents(data.agents.map((a) => ({
          ...a,
          tasksToday: a.tasksToday ?? a.tasks_today ?? 0,
        })))
      }
    } catch {
      /* garde l'état local */
    }
  }, [])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, refreshMs)
    return () => clearInterval(id)
  }, [refresh, refreshMs])

  const setAgentStatus = useCallback((id, status, action) => {
    setAgents((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status, ...(action ? { action } : {}) } : a,
      ),
    )
  }, [])

  const handleToggle = useCallback(
    async (id, enabled) => {
      setLoading(true)
      try {
        const data = await toggleAgent(id, enabled)
        if (data.agents?.length) {
          setAgents(data.agents)
        } else {
          setAgents((prev) =>
            prev.map((a) =>
              a.id === id
                ? { ...a, enabled, status: enabled ? a.status : 'idle', action: enabled ? a.action : 'Désactivé' }
                : a,
            ),
          )
        }
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  return { agents, setAgents, setAgentStatus, handleToggle, refresh, loading }
}
