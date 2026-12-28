import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'
import { ArrowUpRight, CalendarDays, ChevronsLeft, ChevronsRight, FileUp, Folders, LayoutDashboard, LogOut, Menu, PiggyBank, ReceiptText, Search, Target, TrendingUp } from 'lucide-react'
import { api } from '../lib/api'

const groups = [
  {
    title: 'UMUM',
    links: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/cashflow', icon: TrendingUp, label: 'Cash Flow' },
      { to: '/invoices', icon: ReceiptText, label: 'Invoices' },
      { to: '/expenses', icon: ArrowUpRight, label: 'Expenses' },
      { to: '/report', icon: FileUp, label: 'Reports' },
      { to: '/upcoming', icon: CalendarDays, label: 'Upcoming Payments' },
    ],
  },
  {
    title: 'LAINNYA',
    links: [
      { to: '/budget', icon: Target, label: 'Anggaran' },
      { to: '/savings', icon: PiggyBank, label: 'Tabungan' },
      { to: '/segments', icon: Folders, label: 'Segmen' },
    ],
  },
]

export default function Layout() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [mini, setMini] = useState(false)
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')
  const token = localStorage.getItem('token')

  useEffect(() => {
    if (token) api<{ name: string }>('/me').then((u) => setName(u.name)).catch(console.error)
  }, [token])

  if (!token) return <Navigate to="/login" replace />

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  const hide = mini ? 'lg:hidden' : ''

  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white p-4 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Buka menu"><Menu /></button>
        <b className="text-xl">G-Flow</b>
      </header>

      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-10 bg-slate-900/50 lg:hidden" />}

      <aside className={`fixed inset-y-0 left-0 z-10 flex w-64 flex-col border-r border-slate-200 bg-white p-4 transition-all lg:translate-x-0 ${mini ? 'lg:w-20' : ''} ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3">
          <img src="/logo-light.svg" alt="G-Flow" className={`h-9 w-9 ${hide}`} />
          <b className={`mr-auto text-xl ${hide}`}>G-Flow</b>
          <button onClick={() => setMini(!mini)} aria-label="Ciutkan sidebar" className="hidden p-2 lg:block">
            {mini ? <ChevronsRight size={20} /> : <ChevronsLeft size={20} />}
          </button>
        </div>

        <label className={`mt-4 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 ${hide}`}>
          <Search size={16} className="text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari menu..." className="w-full text-sm outline-none" />
        </label>

        <nav className="mt-4 flex-1 space-y-4 overflow-y-auto">
          {groups.map((g) => (
            <div key={g.title} className="space-y-1">
              <p className={`px-3 text-xs font-semibold text-slate-400 ${hide}`}>{g.title}</p>
              {g.links.filter((l) => l.label.toLowerCase().includes(query.toLowerCase())).map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end
                  title={l.label}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  <l.icon size={18} className="shrink-0" />
                  <span className={hide}>{l.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
          <span className={`flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 font-bold ${hide}`}>{name.charAt(0).toUpperCase()}</span>
          <span className={`mr-auto truncate text-sm font-medium ${hide}`}>{name}</span>
          <button onClick={logout} aria-label="Keluar" title="Keluar" className="p-2 text-red-600"><LogOut size={18} /></button>
        </div>
      </aside>

      <main className={mini ? 'lg:pl-20' : 'lg:pl-64'}>
        <div className="mx-auto max-w-7xl space-y-4 p-4 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
