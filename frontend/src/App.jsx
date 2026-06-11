import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { EpiGuardProvider } from './context/EpiGuardContext'
import { OutbreakProvider } from './context/OutbreakContext'
import ErrorBoundary from './components/shared/ErrorBoundary'
import AppShell from './components/layout/AppShell'
import Dashboard from './pages/Dashboard'
import Chat from './pages/Chat'
import Stocks from './pages/Stocks'
import Alerts from './pages/Alerts'
import Validations from './pages/Validations'

export default function App() {
  return (
    <ErrorBoundary>
      <OutbreakProvider>
        <EpiGuardProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="chat" element={<Chat />} />
              <Route path="stocks" element={<Stocks />} />
              <Route path="alertes" element={<Alerts />} />
              <Route path="validations" element={<Validations />} />
            </Route>
          </Routes>
        </BrowserRouter>
        </EpiGuardProvider>
      </OutbreakProvider>
    </ErrorBoundary>
  )
}
