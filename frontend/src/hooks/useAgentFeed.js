import { useState, useEffect, useCallback } from 'react'
import { getAlertes } from '../services/api'
import { normalizeAlertPriority } from '../utils/alertPriority'
import { getAgentStyle } from '../utils/agentColors'
import { INITIAL_FEED } from '../constants/demoData'

const TYPE_BORDER = {
  alert: 'border-l-[var(--color-error)]',
  warning: 'border-l-[var(--color-warning)]',
  info: 'border-l-[var(--color-primary)]',
  success: 'border-l-[var(--color-success)]',
}

function demoToFeedItem(item) {
  const style = getAgentStyle(item.agent)
  return {
    id: item.id,
    agent: item.agent,
    icon: style.icon,
    action: item.message,
    timestamp: item.time,
    type: item.type,
    borderClass: TYPE_BORDER[item.type] || TYPE_BORDER.info,
  }
}

function alertToFeedItem(alerte) {
  const agent = alerte.agent_source || 'EpiGuard'
  const style = getAgentStyle(agent)
  const priorite = normalizeAlertPriority(alerte)
  let type = 'info'
  if (priorite === 'URGENTE' || priorite === 'HAUTE') type = 'alert'
  else if (alerte.type?.includes('stock')) type = 'warning'
  else if (alerte.type?.includes('rapport')) type = 'success'

  return {
    id: alerte.id_alerte,
    agent,
    icon: style.icon,
    action: alerte.message || alerte.type,
    timestampAt: alerte.date_alerte,
    priorite,
    type,
    borderClass: TYPE_BORDER[type] || TYPE_BORDER.info,
  }
}

export function useAgentFeed(refreshMs = 20000, outbreakId = null) {
  const [feedItems, setFeedItems] = useState(() => INITIAL_FEED.map(demoToFeedItem))
  const [hasActivity, setHasActivity] = useState(true)

  const addFeedItem = useCallback((item) => {
    const style = getAgentStyle(item.agent)
    const entry = {
      id: `feed-${Date.now()}`,
      agent: item.agent,
      icon: style.icon,
      action: item.message,
      timestampAt: new Date().toISOString(),
      type: item.type || 'info',
      borderClass: TYPE_BORDER[item.type] || TYPE_BORDER.info,
    }
    setFeedItems((prev) => [entry, ...prev].slice(0, 12))
    setHasActivity(true)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const data = await getAlertes(outbreakId ? { outbreak_id: outbreakId } : {})
      const items = (data.alertes || []).slice(0, 10).map(alertToFeedItem)
      if (items.length > 0) {
        setFeedItems(items)
        setHasActivity(true)
      }
    } catch {
      /* conserve le feed démo */
    }
  }, [outbreakId])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, refreshMs)
    return () => clearInterval(id)
  }, [refresh, refreshMs, outbreakId])

  return { feedItems, hasActivity, addFeedItem, refresh, setFeedItems }
}
