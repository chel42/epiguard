import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import BottomNav from './BottomNav'

const PAGE_TITLES = {
  '/': 'Command Center',
  '/chat': 'Chat EpiGuard',
  '/stocks': 'Stocks médicaux',
  '/alertes': 'Alertes actives',
}

export default function AppShell() {
  const { pathname } = useLocation()
  const title = PAGE_TITLES[pathname] || 'EpiGuard'
  const isChat = pathname === '/chat'

  return (
    <div className="min-h-dvh flex bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        <TopBar title={title} />
        <main
          className={`flex-1 w-full overflow-x-hidden ${
            isChat ? 'pb-36 lg:pb-4' : 'pb-20 lg:pb-4'
          }`}
        >
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  )
}
