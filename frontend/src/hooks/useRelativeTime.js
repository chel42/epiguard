import { useEffect, useMemo, useState } from 'react'
import { formatRelativeTime } from '../utils/format'

/** Recalcule « à l'instant », « il y a X min » toutes les 15 s sans recharger la page */
export function useRelativeTime(dateInput, intervalMs = 15000) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs, dateInput])

  return useMemo(() => formatRelativeTime(dateInput), [dateInput, tick])
}
