import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import NavDrawer from './NavDrawer'

export default function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="app-layout">
      <Sidebar />
      <NavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="main-content">
        <TopBar onMenuClick={() => setDrawerOpen(true)} />
        <div className="main-scroll">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
