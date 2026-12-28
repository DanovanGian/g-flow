import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, PiggyBank, Wallet } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import Notifications from '../components/Notifications'
import { api } from '../lib/api'
import { rupiah, type Period, type PeriodDetail, type Transaction } from '../lib/types'

const sum = (items: Transaction[], type: Transaction['type']) =>
  items.filter((item) => item.type === type).reduce(
    (total, item) => total + (type === 'expense' ? Math.abs(item.amount) : item.amount),
    0,
  )

export default function Dashboard() {
  const [now] = useState(() => new Date())
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [period, setPeriod] = useState<PeriodDetail>()
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [items, periods] = await Promise.all([
          api<Transaction[]>('/transactions'),
          api<Period[]>('/periods'),
        ])
        const currentPeriod = periods.find((item) =>
          item.month === now.getMonth() + 1 && item.year === now.getFullYear())
        const detail = currentPeriod
          ? await api<PeriodDetail>(`/periods/${currentPeriod.id}`)
          : undefined

        if (!cancelled) {
          setTransactions(items)
          setPeriod(detail)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan.')
      }
    }

    load()
    return () => { cancelled = true }
  }, [now])

  const currentMonth = transactions.filter((item) => {
    const date = new Date(item.date)
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  })
  const income = sum(currentMonth, 'income')
  const expenses = sum(currentMonth, 'expense')
  const balance = sum(transactions, 'income') - sum(transactions, 'expense')
  const spent = (period?.period.budgets ?? [])
    .flatMap((budget) => budget.expenses ?? [])
    .reduce((total, expense) => total + expense.amount, 0)
  const remaining = period ? period.total_allocated - spent : undefined

  const trend: { day: number; Masuk: number; Keluar: number }[] = []
  for (let day = 1; day <= now.getDate(); day++) {
    const daily = currentMonth.filter((item) => new Date(item.date).getDate() === day)
    trend.push({ day, Masuk: sum(daily, 'income'), Keluar: sum(daily, 'expense') })
  }

  const monthLabel = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  const cards = [
    { label: 'Saldo saat ini', value: rupiah(balance), detail: 'Dari seluruh transaksi', icon: Wallet, color: 'text-brand' },
    { label: 'Pemasukan bulan ini', value: rupiah(income), detail: monthLabel, icon: ArrowDownLeft, color: 'text-emerald-600' },
    { label: 'Pengeluaran bulan ini', value: rupiah(expenses), detail: monthLabel, icon: ArrowUpRight, color: 'text-red-600' },
    {
      label: 'Sisa anggaran',
      value: remaining === undefined ? 'Belum diatur' : rupiah(remaining),
      detail: period ? monthLabel : 'Atur anggaran bulan ini',
      icon: PiggyBank,
      color: 'text-amber-600',
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500">Ringkasan keuangan {monthLabel}.</p>
        </div>
        <Link to="/cashflow" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
          Lihat Cash Flow <ArrowRight size={16} />
        </Link>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Notifications data={transactions} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, detail, icon: Icon, color }) => (
          <section key={label} className="card space-y-4">
            <div className="flex items-center gap-3">
              <span className={`rounded-xl bg-slate-100 p-2 ${color}`}><Icon size={20} /></span>
              <b className="text-sm">{label}</b>
            </div>
            <div>
              <p className="text-xl font-bold">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
            </div>
          </section>
        ))}
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h2 className="font-bold">Arus kas bulan ini</h2>
            <p className="text-sm text-slate-500">Pemasukan dan pengeluaran per hari</p>
          </div>
          <Link to="/cashflow" className="text-sm font-semibold text-brand">Lihat detail →</Link>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend}>
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip formatter={(value) => rupiah(Number(value))} labelFormatter={(day) => `Tanggal ${day}`} />
              <Area type="monotone" dataKey="Masuk" stroke="#1f5560" fill="#1f5560" fillOpacity={0.12} />
              <Area type="monotone" dataKey="Keluar" stroke="#dc2626" fill="#dc2626" fillOpacity={0.1} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="font-bold">Akses cepat</h2>
          <p className="text-sm text-slate-500">Kelola anggaran atau tinjau transaksi.</p>
        </div>
        <Link to="/budget" className="btn-secondary !py-2 text-sm">Atur anggaran</Link>
        <Link to="/cashflow" className="btn-secondary !py-2 text-sm">Lihat transaksi</Link>
      </section>
    </>
  )
}
