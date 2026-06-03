import { useState, useEffect, useCallback, useRef } from 'react'
import { getDashboard } from '../services/api'

const CACHE_KEY = 'epiguard_dashboard_cache'

export function useDashboard(intervalMs = 30000) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [online, setOnline] = useState(navigator.onLine)
  const mounted = useRef(true)

  const loadFromCache = () => {
    try {
      const raw = localStorage.getItem(CACHE_KEY)
      if (raw) return JSON.parse(raw)
    } catch {
      /* ignore */
    }
    return null
  }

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
        setData(result)
        setError(null)
        saveCache(result)
      }
    } catch (e) {
      if (mounted.current) {
        const cached = loadFromCache()
        if (cached) {
          setData(cached)
          setError('Mode hors ligne — données en cache')
        } else {
          setError(e.message || 'Erreur de connexion')
        }
      }
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    const cached = loadFromCache()
    if (cached) setData(cached)

    refresh()
    const id = setInterval(refresh, intervalMs)

    const onOnline = () => {
      setOnline(true)
      refresh()
    }
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      mounted.current = false
      clearInterval(id)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [refresh, intervalMs])

  return { data, loading, error, refresh, online }
}
