import { Outlet } from 'react-router-dom'
import { AppLayoutProvider, useAppLayout } from '../../context/AppLayoutContext'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import NavDrawer from './NavDrawer'

function AppShellInner() {
  const { navDrawerOpen, openNavDrawer, closeNavDrawer } = useAppLayout()

  const handleOpenNav = () => openNavDrawer()

  return (
    <div className="app-layout">
      <Sidebar />
      <NavDrawer open={navDrawerOpen} onClose={closeNavDrawer} />
      <div className={`main-content ${navDrawerOpen ? 'main-content--nav-open' : ''}`}>
        <TopBar onMenuClick={handleOpenNav} />
        <div className="main-scroll">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default function AppShell() {
  return (
    <AppLayoutProvider>
      <AppShellInner />
    </AppLayoutProvider>
  )
}
