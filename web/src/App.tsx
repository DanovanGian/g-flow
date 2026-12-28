import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import AuthPage from './pages/AuthPage'
import ComingSoon from './pages/ComingSoon'
import Budget from "./pages/Budget"
import CashFlow from './pages/CashFlow'
import Dashboard from './pages/Dashboard'
import SavingsPage from './pages/SavingsPage'
import Segments from './pages/Segments'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/budget" element={<Budget />} />
          <Route path="/cashflow" element={<CashFlow />} />
          <Route path="/invoices" element={<ComingSoon title="Invoices" />} />
          <Route path="/expenses" element={<ComingSoon title="Expenses" />} />
          <Route path="/report" element={<ComingSoon title="Report" />} />
          <Route path="/upcoming" element={<ComingSoon title="Upcoming Payments" />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/segments" element={<Segments />} />
        </Route>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      </Routes>
    </BrowserRouter>
  )
}
