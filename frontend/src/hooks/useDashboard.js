import { useState, useEffect, useCallback, useRef } from 'react'
import { getDashboard } from '../services/api'
import { DEMO_DATA } from '../constants/demoData'

const CACHE_KEY = 'epiguard_dashboard_cache'
const RETRY_OFFLINE_MS = 10000

export function useDashboard(intervalMs = 30000, onReconnected) {
  const [data, setData] = useState(DEMO_DATA)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [apiConnected, setApiConnected] = useState(false)
  const [isDemo, setIsDemo] = useState(true)
  const mounted = useRef(true)
  const wasConnected = useRef(false)

  const saveCache = (payload) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload))
    } catch {
      /* ignore */
    }
  }

  const refresh = useCallback(async () => {
    try {
      const result = await getDashboard()
      if (mounted.current) {
        if (!wasConnected.current && onReconnected) {
          onReconnected()
        }
        wasConnected.current = true
        setApiConnected(true)
        setIsDemo(false)
        setData(result)
        setError(null)
        saveCache(result)
      }
    } catch (e) {
      if (mounted.current) {
        console.warn('API indisponible — mode démonstration activé')
        wasConnected.current = false
        setApiConnected(false)
        setIsDemo(true)
        setData({ ...DEMO_DATA, derniere_mise_a_jour: new Date().toISOString() })
        setError(e.message || 'Erreur de connexion')
      }
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [onReconnected])

  useEffect(() => {
    mounted.current = true
    refresh()
    const id = setInterval(refresh, intervalMs)
    return () => {
      mounted.current = false
      clearInterval(id)
    }
  }, [refresh, intervalMs])

  useEffect(() => {
    if (apiConnected) return undefined
    const retryId = setInterval(refresh, RETRY_OFFLINE_MS)
    return () => clearInterval(retryId)
  }, [apiConnected, refresh])

  return { data, loading, error, refresh, apiConnected, isDemo }
}
