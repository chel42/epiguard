import { useCallback, useEffect, useState } from 'react'
import { getValidationsEnAttente } from '../services/api'

export function useValidations(intervalMs = 30000, outbreakId) {
  const [count, setCount] = useState(0)
  const [data, setData] = useState({ commandes: [], declarations: [] })
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const result = await getValidationsEnAttente(outbreakId)
      setData({
        commandes: result.commandes || [],
        declarations: result.declarations || [],
      })
      setCount(result.total ?? 0)
    } catch (e) {
      console.warn('[Validations]', e.message)
    } finally {
      setLoading(false)
    }
  }, [outbreakId])

  useEffect(() => {
    refresh()
    if (!intervalMs) return undefined
    const id = setInterval(refresh, intervalMs)
    return () => clearInterval(id)
  }, [refresh, intervalMs])

  return { count, data, loading, refresh }
}
