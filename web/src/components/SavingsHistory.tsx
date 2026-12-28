import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { rupiah, type Period } from '../lib/types'

type Tx = { id: number; type: string; amount: number; period_id: number | null; created_at: string }

const labels: Record<string, string> = {
  sweep: 'Sisa anggaran',
  deficit: 'Anggaran minus',
  unallocated: 'Pemasukan belum dibagi',
  purchase: 'Beli wishlist',
}

export default function SavingsHistory({ data }: { data: unknown }) {
  const [items, setItems] = useState<Tx[]>([])
  const [periods, setPeriods] = useState<Period[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api<{ transactions: Tx[] }>('/savings'), api<Period[]>('/periods')])
      .then(([s, p]) => {
        setItems(s.transactions)
        setPeriods(p)
      })
      .catch((err: Error) => setError(err.message))
  }, [data])

  function detail(t: Tx) {
    const p = periods.find((x) => x.id === t.period_id)
    return p ? `Periode ${p.month}/${p.year}` : new Date(t.created_at).toLocaleDateString('id-ID')
  }

  return (
    <section className="card space-y-3">
      <h2 className="font-bold">Riwayat tabungan</h2>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!items.length && <p className="text-sm text-slate-500">Belum ada. Riwayat muncul setelah tutup bulan.</p>}
      {items.map((t) => (
        <div key={t.id} className="flex justify-between border-t border-slate-100 pt-3 text-sm">
          <div>
            <p>{labels[t.type] ?? t.type}</p>
            <p className="text-slate-400">{detail(t)}</p>
          </div>
          <span className={t.amount < 0 ? 'text-red-600' : 'text-emerald-600'}>
            {t.amount > 0 && '+'}{rupiah(t.amount)}
          </span>
        </div>
      ))}
    </section>
  )
}
