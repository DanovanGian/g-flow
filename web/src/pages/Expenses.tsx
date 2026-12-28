import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Download, Plus, Search } from 'lucide-react'
import { api } from '../lib/api'
import { openExpenseProof } from '../lib/expenseProof'
import { rupiah, type Transaction } from '../lib/types'

const control = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm'

export default function Expenses() {
  const [now] = useState(() => new Date())
  const [items, setItems] = useState<Transaction[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api<Transaction[]>('/transactions')
      .then((data) => {
        if (!cancelled) setItems(data.filter((item) => item.type === 'expense'))
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const monthItems = items.filter((item) => {
    const date = new Date(item.date)
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  })
  const monthTotal = monthItems.reduce((total, item) => total + Math.abs(item.amount), 0)
  const categories = [...new Set(items.map((item) => item.category))].sort((a, b) => a.localeCompare(b, 'id'))
  const rows = items
    .filter((item) => category === 'all' || item.category === category)
    .filter((item) => `${item.note} ${item.category}`.toLocaleLowerCase('id').includes(query.toLocaleLowerCase('id')))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  async function showProof(id: string) {
    setError('')
    try {
      await openExpenseProof(id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bukti pengeluaran tidak bisa dibuka.')
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Expenses</h1>
          <p className="text-sm text-slate-500">Kelola dan tinjau riwayat pengeluaranmu.</p>
        </div>
        <Link to="/budget" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
          <Plus size={16} /> Catat pengeluaran
        </Link>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card">
          <p className="text-sm text-slate-500">Pengeluaran bulan ini</p>
          <p className="mt-2 text-2xl font-bold">{rupiah(monthTotal)}</p>
          <p className="mt-1 text-xs text-slate-500">{now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</p>
        </section>
        <section className="card">
          <p className="text-sm text-slate-500">Transaksi bulan ini</p>
          <p className="mt-2 text-2xl font-bold">{monthItems.length}</p>
          <p className="mt-1 text-xs text-slate-500">Semua kategori pengeluaran</p>
        </section>
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-bold">Riwayat pengeluaran</h2>
          <label className={`flex items-center gap-2 ${control}`}>
            <Search size={16} className="text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari transaksi..." className="min-w-32 outline-none" />
          </label>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className={control}>
            <option value="all">Semua kategori</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>

        {loading ? <p className="py-6 text-center text-sm text-slate-500">Memuat pengeluaran...</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="text-slate-500">
                <tr>{['Transaksi', 'Kategori', 'Jumlah', 'Bukti'].map((heading) => <th key={heading} className="py-2 font-medium">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-3">
                      <p className="font-medium">{item.note || item.category}</p>
                      <p className="text-xs text-slate-400">{new Date(item.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                    </td>
                    <td><span className="rounded-lg border border-slate-200 px-2 py-1 text-xs">{item.category}</span></td>
                    <td className="font-medium text-red-600">−{rupiah(Math.abs(item.amount))}</td>
                    <td>
                      {item.has_proof ? (
                        <button onClick={() => showProof(item.id)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs">
                          <Download size={14} /> Lihat
                        </button>
                      ) : <span className="text-slate-400">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="py-4 text-center text-sm text-slate-500">Tidak ada pengeluaran yang cocok.</p>}
          </div>
        )}
      </section>
    </>
  )
}
