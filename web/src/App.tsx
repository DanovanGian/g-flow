import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import AuthPage from './pages/AuthPage'
import Budget from "./pages/Budget"
import CashFlow from './pages/CashFlow'
import Dashboard from './pages/Dashboard'
import Expenses from './pages/Expenses'
import Invoices from './pages/Invoices'
import Reports from './pages/Reports'
import SavingsPage from './pages/SavingsPage'
import Segments from './pages/Segments'
import UpcomingPayments from './pages/UpcomingPayments'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/budget" element={<Budget />} />
          <Route path="/cashflow" element={<CashFlow />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/report" element={<Reports />} />
          <Route path="/upcoming" element={<UpcomingPayments />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/segments" element={<Segments />} />
        </Route>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      </Routes>
    </BrowserRouter>
  )
}
