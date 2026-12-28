import { useState } from 'react'
import { Download } from 'lucide-react'
import { rupiah, type Transaction } from '../lib/types'

async function openProof(id: string) {
  const tab = window.open()
  const res = await fetch(`/api/expenses/${id.replace('expense-', '')}/proof`, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  })
  if (!res.ok) return tab?.close()
  if (tab) tab.location.href = URL.createObjectURL(await res.blob())
}

const control = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm'

export default function RecentTable({ items }: { items: Transaction[] }) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [sort, setSort] = useState('new')

  const rows = items
    .filter((t) => type === 'all' || t.type === type)
    .filter((t) => `${t.note} ${t.category}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'big') return b.amount - a.amount
      const diff = new Date(b.date).getTime() - new Date(a.date).getTime()
      return sort === 'new' ? diff : -diff
    })
    .slice(0, 8)

  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-2">
        <b className="mr-auto">Recent Cash Flow</b>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari..." className={control} />
        <select value={type} onChange={(e) => setType(e.target.value)} className={control}>
          <option value="all">Semua</option>
          <option value="income">Masuk</option>
          <option value="expense">Keluar</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={control}>
          <option value="new">Terbaru</option>
          <option value="old">Terlama</option>
          <option value="big">Terbesar</option>
        </select>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="text-slate-500">
            <tr>{['Transaksi', 'Kategori', 'Jumlah', 'Bukti'].map((h) => <th key={h} className="py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-slate-100">
                <td className="py-3">
                  <p className="font-medium">{t.note || t.category}</p>
                  <p className="text-xs text-slate-400">{new Date(t.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </td>
                <td><span className="rounded-lg border border-slate-200 px-2 py-1 text-xs">{t.category}</span></td>
                <td className={t.type === 'income' ? 'text-emerald-600' : 'text-red-600'}>
                  {t.type === 'income' ? '+' : '-'}{rupiah(t.amount)}
                </td>
                <td>
                  {t.has_proof ? (
                    <button onClick={() => openProof(t.id)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs">
                      <Download size={14} /> Lihat
                    </button>
                  ) : <span className="text-slate-400">-</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="py-4 text-center text-sm text-slate-500">Belum ada transaksi.</p>}
      </div>
    </section>
  )
}
