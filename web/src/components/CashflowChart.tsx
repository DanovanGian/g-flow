import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { rupiah, type Transaction } from '../lib/types'

const COLORS = ['#60a5fa', '#4b8077', '#86c96b', '#e57373', '#e9bd55', '#171717']
const compact = new Intl.NumberFormat('id-ID', { notation: 'compact' })

export default function CashflowChart({ items }: { items: Transaction[] }) {
  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [range, setRange] = useState<'week' | 'month'>('week')

  const now = new Date()
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()]
  const monday = d - ((now.getDay() + 6) % 7)
  const week = range === 'week'
  const start = week ? new Date(y, m, monday) : new Date(y, m, 1)
  const end = week ? new Date(y, m, monday + 7) : new Date(y, m + 1, 1)
  const prevStart = week ? new Date(y, m, monday - 7) : new Date(y, m - 1, 1)

  const between = (from: Date, to: Date) =>
    items.filter((t) => t.type === type && new Date(t.date) >= from && new Date(t.date) < to)
  const sum = (list: Transaction[]) => list.reduce((s, t) => s + Math.abs(t.amount), 0)

  const current = between(start, end)
  const total = sum(current)
  const previous = sum(between(prevStart, start))
  const change = previous ? ((total - previous) / previous) * 100 : null
  const good = type === 'income' ? (change ?? 0) >= 0 : (change ?? 0) <= 0

  const byCategory = new Map<string, number>()
  current.forEach((t) => byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount))
  let series = [...byCategory].sort((a, b) => b[1] - a[1])
  if (series.length > 6) {
    series = [...series.slice(0, 5), ['Lainnya', series.slice(5).reduce((s, x) => s + x[1], 0)]]
  }
  const indexOf = (category: string) => {
    const i = series.findIndex(([name]) => name === category)
    return i >= 0 ? i : series.length - 1
  }

  const data: Record<string, string | number>[] = []
  const rowByDay = new Map<string, Record<string, string | number>>()
  for (const day = new Date(start); day < end; day.setDate(day.getDate() + 1)) {
    const row: Record<string, string | number> = {
      label: week ? day.toLocaleDateString('id-ID', { weekday: 'short' }) : String(day.getDate()),
    }
    series.forEach((_, i) => (row[`s${i}`] = 0))
    data.push(row)
    rowByDay.set(day.toDateString(), row)
  }
  current.forEach((t) => {
    const row = rowByDay.get(new Date(t.date).toDateString())
    if (row) row[`s${indexOf(t.category)}`] = Number(row[`s${indexOf(t.category)}`]) + Math.abs(t.amount)
  })

  const tab = (active: boolean) => `rounded-lg px-4 py-1.5 text-sm font-medium ${active ? 'bg-white shadow' : 'text-slate-500'}`

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <b className="mr-auto">Cash Flow Breakdown</b>
        <div className="flex rounded-xl bg-slate-100 p-1">
          <button onClick={() => setType('expense')} className={tab(type === 'expense')}>↙ Keluar</button>
          <button onClick={() => setType('income')} className={tab(type === 'income')}>↗ Masuk</button>
        </div>
        <select value={range} onChange={(e) => setRange(e.target.value as 'week' | 'month')} className="rounded-lg bg-white p-1 text-sm">
          <option value="week">Minggu ini</option>
          <option value="month">Bulan ini</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="text-4xl font-bold">{rupiah(total)}</p>
        {change !== null && (
          <span className={`rounded-lg px-2 py-1 text-sm font-medium ${good ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
            {change >= 0 ? '↗ +' : '↘ '}{change.toFixed(1)}%
          </span>
        )}
      </div>

      <div className="h-72 rounded-xl bg-slate-50 p-2">
        {series.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickFormatter={(v) => compact.format(v)} tickLine={false} axisLine={false} width={56} fontSize={12} />
              <Tooltip formatter={(v) => rupiah(Number(v))} />
              {series.map(([name], i) => (
                <Line key={name} type="monotone" dataKey={`s${i}`} name={name} stroke={COLORS[i]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="flex h-full items-center justify-center text-sm text-slate-500">Belum ada data.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
        {series.map(([name, value], i) => (
          <div key={name} className="rounded-xl border border-slate-200 p-3">
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <span className="h-2 w-2 rounded-sm" style={{ background: COLORS[i] }} />
              {name}
            </p>
            <b>{rupiah(value)}</b>
          </div>
        ))}
      </div>
    </section>
  )
}
