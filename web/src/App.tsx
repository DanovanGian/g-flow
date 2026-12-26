import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'

function Private() {
  return localStorage.getItem('token') ? <Dashboard /> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Private />} />
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      </Routes>
    </BrowserRouter>
  )
}
