import { useState, useEffect, useCallback, useRef } from 'react'
import { getAlertes, getEvents } from '../services/api'
import { normalizeAlertPriority } from '../utils/alertPriority'
import { getAgentStyle } from '../utils/agentColors'
import { INITIAL_FEED } from '../constants/demoData'

const TYPE_BORDER = {
  alert: 'border-l-[var(--color-error)]',
  warning: 'border-l-[var(--color-warning)]',
  info: 'border-l-[var(--color-primary)]',
  success: 'border-l-[var(--color-success)]',
}

const MANUAL_TTL_MS = 30 * 60 * 1000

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
    source: 'demo',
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
  else if (alerte.type?.includes('commande')) type = 'warning'

  return {
    id: alerte.id_alerte,
    agent,
    icon: style.icon,
    action: alerte.message || alerte.type,
    timestampAt: alerte.date_alerte,
    priorite,
    type,
    borderClass: TYPE_BORDER[type] || TYPE_BORDER.info,
    source: 'api',
  }
}

function eventToFeedItem(event) {
  const agent = event.agent_source || 'Orchestrator'
  const style = getAgentStyle(agent)
  const payload = event.payload || {}
  const type = event.type || ''
  let label = payload.message
  if (!label) {
    if (type === 'PatientSuspectEnregistre') {
      label = `Triage ${payload.patient_id || ''} — risque ${payload.niveau_risque || 'N/A'}`
    } else if (type === 'ContactsEnregistres') {
      label = `${payload.nombre_contacts || 0} contact(s) enregistré(s)`
    } else if (type === 'StockCritique') {
      label = `Analyse stocks — ${payload.alertes_creees || 0} alerte(s)`
    } else if (type === 'RapportGenere') {
      label = `Rapport ${payload.id_rapport || 'généré'}`
    } else {
      label = type || 'Événement agent'
    }
  }

  return {
    id: event.id_event,
    agent,
    icon: style.icon,
    action: label,
    timestampAt: event.date_event,
    type: 'info',
    borderClass: TYPE_BORDER.info,
    source: 'event',
  }
}

function mergeFeedItems(manualItems, apiItems) {
  const seen = new Set()
  const out = []
  for (const item of [...manualItems, ...apiItems]) {
    const key = item.id || `${item.agent}-${item.action}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out.slice(0, 15)
}

export function useAgentFeed(refreshMs = 20000, outbreakId = null) {
  const [feedItems, setFeedItems] = useState(() => INITIAL_FEED.map(demoToFeedItem))
  const [hasActivity, setHasActivity] = useState(true)
  const manualItemsRef = useRef([])

  const addFeedItem = useCallback((item) => {
    const style = getAgentStyle(item.agent)
    const entry = {
      id: `feed-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      agent: item.agent,
      icon: style.icon,
      action: item.message,
      timestampAt: new Date().toISOString(),
      type: item.type || 'info',
      borderClass: TYPE_BORDER[item.type] || TYPE_BORDER.info,
      source: 'manual',
      createdAt: Date.now(),
    }
    manualItemsRef.current = [entry, ...manualItemsRef.current].slice(0, 8)
    setFeedItems((prev) => mergeFeedItems(manualItemsRef.current, prev.filter((i) => i.source !== 'manual')))
    setHasActivity(true)
  }, [])

  const refresh = useCallback(async () => {
    const now = Date.now()
    manualItemsRef.current = manualItemsRef.current.filter(
      (i) => now - (i.createdAt || 0) < MANUAL_TTL_MS,
    )

    try {
      const params = outbreakId ? { outbreak_id: outbreakId } : {}
      const [alertesRes, eventsRes] = await Promise.all([
        getAlertes(params),
        getEvents(outbreakId).catch(() => ({ events: [] })),
      ])

      const fromAlertes = (alertesRes.alertes || []).slice(0, 8).map(alertToFeedItem)
      const fromEvents = (eventsRes.events || []).slice(0, 6).map(eventToFeedItem)
      const apiItems = mergeFeedItems(fromEvents, fromAlertes)

      if (apiItems.length > 0 || manualItemsRef.current.length > 0) {
        setFeedItems(mergeFeedItems(manualItemsRef.current, apiItems))
        setHasActivity(true)
      }
    } catch {
      if (manualItemsRef.current.length > 0) {
        setFeedItems((prev) => mergeFeedItems(manualItemsRef.current, prev))
        setHasActivity(true)
      }
    }
  }, [outbreakId])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, refreshMs)
    return () => clearInterval(id)
  }, [refresh, refreshMs, outbreakId])

  return { feedItems, hasActivity, addFeedItem, refresh, setFeedItems }
}
