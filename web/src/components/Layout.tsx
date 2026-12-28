import { useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'

const links = [
  { to: '/', icon: '🏠', label: 'Dashboard' },
  { to: '/cashflow', icon: '💸', label: 'Cashflow' },
  { to: '/invoices', icon: '🧾', label: 'Invoices' },
  { to: '/expenses', icon: '💳', label: 'Expenses' },
  { to: '/report', icon: '📊', label: 'Report' },
  { to: '/upcoming', icon: '📅', label: 'Upcoming Payments' },
  { to: '/savings', icon: '🐷', label: 'Tabungan' },
  { to: '/segments', icon: '🗂️', label: 'Segmen' },
]

export default function Layout() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white p-4 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Buka menu" className="text-2xl">☰</button>
        <b className="text-xl text-emerald-600">G-Flow</b>
      </header>

      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-10 bg-slate-900/50 lg:hidden" />}

      <aside
        className={`fixed inset-y-0 left-0 z-10 flex w-64 flex-col border-r border-slate-200 bg-white p-4 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <b className="px-3 py-2 text-2xl text-emerald-600">G-Flow</b>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <span>{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50">
          Keluar
        </button>
      </aside>

      <main className="lg:pl-64">
        <div className="mx-auto max-w-5xl space-y-4 p-4 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
