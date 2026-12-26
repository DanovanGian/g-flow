import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'

const links = [
  { to: '/', icon: '🏠', label: 'Beranda' },
  { to: '/savings', icon: '🐷', label: 'Tabungan' },
  { to: '/segments', icon: '🗂️', label: 'Segmen' },
]

export default function Layout() {
  const navigate = useNavigate()
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-8">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between p-4">
          <b className="text-xl text-emerald-600">G-Flow</b>
          <button onClick={logout} className="text-sm text-slate-500 hover:text-red-600 sm:order-last">Keluar</button>
          <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-slate-200 bg-white p-2 sm:static sm:ml-auto sm:mr-6 sm:gap-2 sm:border-0 sm:p-0">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end
                className={({ isActive }) =>
                  `flex flex-col items-center rounded-xl px-4 py-2 text-xs font-medium sm:flex-row sm:gap-2 sm:text-sm ${isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'}`}
              >
                <span>{l.icon}</span>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <Outlet />
      </main>
    </div>
  )
}
