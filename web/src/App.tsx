import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import SavingsPage from './pages/SavingsPage'
import Segments from './pages/Segments'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/segments" element={<Segments />} />
        </Route>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      </Routes>
    </BrowserRouter>
  )
}
