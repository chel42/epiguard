import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { activateOutbreak, getOutbreaks } from '../services/api'

const STORAGE_KEY = 'epiguard_active_outbreak_id'

const OutbreakContext = createContext(null)

const DEMO_OUTBREAK = {
  id_outbreak: 'OB-EBOLA-BZV',
  pathogene: 'Ebola',
  site_name: 'Hôpital Central',
  ville: 'Brazzaville',
  pays: 'République du Congo',
  statut: 'epidemie_active',
  est_active: true,
  latitude: -4.2634,
  longitude: 15.2832,
  zoom: 13,
  r0: 2.1,
  r0_intervention: 0.8,
  horizon_projection_jours: 21,
  cas_initiaux: 3,
}

export function OutbreakProvider({ children }) {
  const [outbreaks, setOutbreaks] = useState([])
  const [activeOutbreak, setActiveOutbreak] = useState(DEMO_OUTBREAK)
  const [loading, setLoading] = useState(true)
  const [apiConnected, setApiConnected] = useState(false)

  const loadOutbreaks = useCallback(async () => {
    try {
      const data = await getOutbreaks()
      const list = data.outbreaks || []
      const active = data.active || list.find((o) => o.est_active) || list[0]
      setOutbreaks(list)
      setApiConnected(true)

      const savedId = localStorage.getItem(STORAGE_KEY)
      const saved = list.find((o) => o.id_outbreak === savedId)
      setActiveOutbreak(saved || active || DEMO_OUTBREAK)
    } catch {
      setApiConnected(false)
      setOutbreaks([DEMO_OUTBREAK])
      setActiveOutbreak(DEMO_OUTBREAK)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOutbreaks()
  }, [loadOutbreaks])

  const switchOutbreak = useCallback(async (idOutbreak) => {
    const found = outbreaks.find((o) => o.id_outbreak === idOutbreak)
    if (found) {
      setActiveOutbreak(found)
      localStorage.setItem(STORAGE_KEY, idOutbreak)
    }
    if (apiConnected) {
      try {
        const data = await activateOutbreak(idOutbreak)
        if (data.active) setActiveOutbreak(data.active)
      } catch (e) {
        console.warn('[Outbreak] Activation API échouée', e)
      }
    }
  }, [outbreaks, apiConnected])

  const value = useMemo(
    () => ({
      outbreaks,
      activeOutbreak,
      outbreakId: activeOutbreak?.id_outbreak,
      loading,
      apiConnected,
      switchOutbreak,
      refreshOutbreaks: loadOutbreaks,
    }),
    [outbreaks, activeOutbreak, loading, apiConnected, switchOutbreak, loadOutbreaks],
  )

  return (
    <OutbreakContext.Provider value={value}>
      {children}
    </OutbreakContext.Provider>
  )
}

export function useOutbreak() {
  const ctx = useContext(OutbreakContext)
  if (!ctx) throw new Error('useOutbreak must be used within OutbreakProvider')
  return ctx
}
