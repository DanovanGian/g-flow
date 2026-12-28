import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { api } from '../lib/api'
import { downloadTransactionsCsv } from '../lib/csv'
import { rupiah, type Transaction } from '../lib/types'

const DAY = 24 * 60 * 60 * 1000
const control = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm'

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function sum(items: Transaction[], type: Transaction['type']) {
  return items
    .filter((item) => item.type === type)
    .reduce((total, item) => total + Math.abs(item.amount), 0)
}

function dateLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'medium' })
}

export default function Reports() {
  const [range, setRange] = useState(() => {
    const today = new Date()
    return {
      from: localDateValue(new Date(today.getFullYear(), today.getMonth(), 1)),
      to: localDateValue(today),
    }
  })
  const [items, setItems] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api<Transaction[]>('/transactions')
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const validRange = Boolean(range.from && range.to && range.from <= range.to)
  const start = validRange ? new Date(`${range.from}T00:00:00`) : new Date(0)
  const end = validRange ? new Date(`${range.to}T00:00:00`) : new Date(0)
  end.setDate(end.getDate() + 1)
  const rangeDays = validRange ? Math.round((end.getTime() - start.getTime()) / DAY) : 0
  const previousStart = new Date(start)
  previousStart.setDate(previousStart.getDate() - rangeDays)

  const selected = validRange
    ? items.filter((item) => {
      const date = new Date(item.date)
      return date >= start && date < end
    })
    : []
  const previous = validRange
    ? items.filter((item) => {
      const date = new Date(item.date)
      return date >= previousStart && date < start
    })
    : []

  const income = sum(selected, 'income')
  const expenses = sum(selected, 'expense')
  const net = income - expenses
  const previousIncome = sum(previous, 'income')
  const previousExpenses = sum(previous, 'expense')
  const previousNet = previousIncome - previousExpenses

  const categories = [...selected.filter((item) => item.type === 'expense').reduce((totals, item) => {
    const current = totals.get(item.category) ?? { total: 0, count: 0 }
    current.total += Math.abs(item.amount)
    current.count++
    totals.set(item.category, current)
    return totals
  }, new Map<string, { total: number; count: number }>())]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.total - a.total)
  const maxCategoryTotal = categories[0]?.total ?? 0
  const rows = [...selected].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const metrics = [
    { label: 'Total pemasukan', value: income, previous: previousIncome, color: 'text-emerald-600' },
    { label: 'Total pengeluaran', value: expenses, previous: previousExpenses, color: 'text-red-600' },
    { label: 'Arus kas bersih', value: net, previous: previousNet, color: net >= 0 ? 'text-brand' : 'text-red-600' },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-sm text-slate-500">Analisis transaksi berdasarkan periode.</p>
        </div>
        <button
          onClick={() => downloadTransactionsCsv(rows)}
          disabled={!validRange || !rows.length}
          className="btn-secondary flex items-center gap-2 !py-2 text-sm"
        >
          <Download size={16} /> Ekspor CSV
        </button>
      </div>

      <section className="card flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Dari tanggal</span>
          <input
            type="date"
            value={range.from}
            max={range.to || undefined}
            onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))}
            className={control}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Sampai tanggal</span>
          <input
            type="date"
            value={range.to}
            min={range.from || undefined}
            onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))}
            className={control}
          />
        </label>
        {validRange && (
          <p className="pb-2 text-sm text-slate-500">
            Periode pembanding: {dateLabel(localDateValue(previousStart))} – {dateLabel(localDateValue(new Date(start.getTime() - DAY)))}
          </p>
        )}
      </section>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!validRange && <p role="alert" className="text-sm text-red-600">Tanggal awal harus sebelum atau sama dengan tanggal akhir.</p>}
      {loading && <p className="text-sm text-slate-500">Memuat laporan...</p>}

      {!loading && !error && validRange && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {metrics.map((metric) => {
              const difference = metric.value - metric.previous
              return (
                <section key={metric.label} className="card space-y-3">
                  <p className="text-sm font-medium text-slate-500">{metric.label}</p>
                  <p className={`text-2xl font-bold ${metric.color}`}>{metric.value < 0 && '−'}{rupiah(Math.abs(metric.value))}</p>
                  <p className="text-xs text-slate-500">
                    {previous.length
                      ? `${difference >= 0 ? '+' : '−'}${rupiah(Math.abs(difference))} dibanding periode sebelumnya`
                      : 'Belum ada transaksi pada periode pembanding'}
                  </p>
                </section>
              )
            })}
          </div>

          <section className="card space-y-4">
            <div>
              <h2 className="font-bold">Pengeluaran per kategori</h2>
              <p className="text-sm text-slate-500">{dateLabel(range.from)} – {dateLabel(range.to)}</p>
            </div>
            {categories.length ? (
              <div className="space-y-4">
                {categories.map((category) => (
                  <div key={category.name} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="mr-auto font-medium">{category.name}</span>
                      <span className="text-slate-500">{category.count} transaksi</span>
                      <b>{rupiah(category.total)}</b>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(category.total / maxCategoryTotal) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Belum ada pengeluaran pada periode ini.</p>
            )}
          </section>

          <section className="card">
            <h2 className="font-bold">Rincian transaksi</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[38rem] text-left text-sm">
                <thead className="text-slate-500">
                  <tr>{['Tanggal', 'Jenis', 'Kategori', 'Catatan', 'Jumlah'].map((heading) => <th key={heading} className="py-2 font-medium">{heading}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id} className="border-t border-slate-100">
                      <td className="py-3">{new Date(item.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
                      <td className={item.type === 'income' ? 'text-emerald-600' : 'text-red-600'}>{item.type === 'income' ? 'Masuk' : 'Keluar'}</td>
                      <td>{item.category}</td>
                      <td>{item.note || '—'}</td>
                      <td className={item.type === 'income' ? 'text-emerald-600' : 'text-red-600'}>
                        {item.type === 'income' ? '+' : '−'}{rupiah(Math.abs(item.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <p className="py-4 text-center text-sm text-slate-500">Tidak ada transaksi pada periode ini.</p>}
            </div>
          </section>
        </>
      )}
    </>
  )
}
