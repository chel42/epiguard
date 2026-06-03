import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const AppLayoutContext = createContext(null)

export function AppLayoutProvider({ children }) {
  const [navDrawerOpen, setNavDrawerOpen] = useState(false)

  const openNavDrawer = useCallback(() => setNavDrawerOpen(true), [])
  const closeNavDrawer = useCallback(() => setNavDrawerOpen(false), [])

  const value = useMemo(
    () => ({
      navDrawerOpen,
      setNavDrawerOpen,
      openNavDrawer,
      closeNavDrawer,
    }),
    [navDrawerOpen, openNavDrawer, closeNavDrawer],
  )

  return <AppLayoutContext.Provider value={value}>{children}</AppLayoutContext.Provider>
}

export function useAppLayout() {
  const ctx = useContext(AppLayoutContext)
  if (!ctx) {
    throw new Error('useAppLayout doit être utilisé dans AppLayoutProvider')
  }
  return ctx
}
