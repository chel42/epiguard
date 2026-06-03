import { useState, useEffect, useCallback } from 'react'
import { getAlertes } from '../services/api'
import { formatRelativeTime } from '../utils/format'
import { getAgentStyle } from '../utils/agentColors'

function alertToFeedItem(alerte) {
  const agent = alerte.agent_source || 'EpiGuard'
  const style = getAgentStyle(agent)
  const priorite = (alerte.priorite || '').toUpperCase()
  let type = 'info'
  if (priorite === 'URGENTE' || priorite === 'HAUTE') type = 'alert'
  else if (alerte.type?.includes('stock')) type = 'warning'
  else if (alerte.type?.includes('rapport')) type = 'success'

  return {
    id: alerte.id_alerte,
    agent,
    icon: style.icon,
    action: alerte.message || alerte.type,
    timestamp: formatRelativeTime(alerte.date_alerte),
    type,
    rawDate: alerte.date_alerte,
  }
}

export function useAgentFeed(refreshMs = 20000) {
  const [feedItems, setFeedItems] = useState([])
  const [isLive, setIsLive] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await getAlertes()
      const items = (data.alertes || [])
        .slice(0, 10)
        .map(alertToFeedItem)
      setFeedItems(items)
      setIsLive(true)
    } catch {
      setIsLive(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, refreshMs)
    return () => clearInterval(id)
  }, [refresh, refreshMs])

  return { feedItems, isLive, refresh }
}
