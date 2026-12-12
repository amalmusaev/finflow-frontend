import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Transactions } from './pages/Transactions'
import { Wallet } from './pages/Wallet'
import { Settings } from './pages/Settings'
import { QuickActionProvider } from './context/QuickActionContext'

export default function App() {
  return (
    <QuickActionProvider>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="wallet" element={<Wallet />} />
          <Route path="accounts" element={<Navigate to="/wallet" replace />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </QuickActionProvider>
  )
}
