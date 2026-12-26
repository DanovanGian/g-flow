import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/savings', label: 'Tabungan' },
  { to: '/segments', label: 'Segmen' },
]

export default function Layout() {
  const navigate = useNavigate()
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <nav className="bg-white shadow">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-4 p-4">
          <b className="mr-auto text-xl text-emerald-600">G-Flow</b>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              className={({ isActive }) => (isActive ? 'font-semibold text-emerald-600' : 'text-slate-500')}
            >
              {l.label}
            </NavLink>
          ))}
          <button onClick={logout} className="text-red-600">Keluar</button>
        </div>
      </nav>
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <Outlet />
      </main>
    </div>
  )
}
