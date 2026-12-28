import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, FileText, Plus, Sparkles } from 'lucide-react'
import CashflowChart from '../components/CashflowChart'
import RecentTable from '../components/RecentTable'
import { api } from '../lib/api'
import { rupiah, type Transaction } from '../lib/types'

const sum = (list: Transaction[], type: Transaction['type']) =>
  list.filter((t) => t.type === type).reduce((s, t) => s + (type === 'expense' ? Math.abs(t.amount) : t.amount), 0)

const inMonth = (t: Transaction, month: Date) => {
  const d = new Date(t.date)
  return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear()
}

function insights(current: Transaction[], previous: Transaction[]) {
  const result: { title: string; text: string }[] = []
  const now = new Date()
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()

  const total = (list: Transaction[], category: string) => sum(list.filter((t) => t.category === category), 'expense')
  for (const category of new Set(current.map((t) => t.category))) {
    const before = total(previous, category)
    const after = total(current, category)
    if (before && after > before * 1.5) {
      result.push({ title: 'Pengeluaran tidak biasa', text: `${category} naik ${Math.round((after / before - 1) * 100)}% dari bulan lalu.` })
      break
    }
  }

  const income = sum(current, 'income')
  const projected = (sum(current, 'expense') / now.getDate()) * days
  if (income && projected > income) {
    result.push({ title: 'Potensi kekurangan', text: `Dengan laju sekarang, pengeluaran bulan ini sekitar ${rupiah(Math.round(projected))}, melebihi pemasukan.` })
  }
  if (!result.length) result.push({ title: 'Aman', text: 'Belum ada hal yang perlu diperhatikan.' })
  return result
}

export default function CashFlow() {
  const [items, setItems] = useState<Transaction[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api<Transaction[]>('/transactions').then(setItems).catch((err: Error) => setError(err.message))
  }, [])

  const now = new Date()
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const current = items.filter((t) => inMonth(t, now))
  const previous = items.filter((t) => inMonth(t, lastMonth))

  const biggest = (type: Transaction['type']) => current.filter((t) => t.type === type)
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0]
  const categories = [...new Set(current.filter((t) => t.type === 'expense').map((t) => t.category))].map((name) => {
    const list = current.filter((t) => t.type === 'expense' && t.category === name)
    return { name, count: list.length, total: sum(list, 'expense') }
  })
  const frequent = [...categories].sort((a, b) => b.count - a.count)[0]
  const costly = [...categories].sort((a, b) => b.total - a.total)[0]
  const top = [
    { label: 'Pemasukan tertinggi', sub: biggest('income')?.note || biggest('income')?.category, value: biggest('income')?.amount },
    { label: 'Pengeluaran terbesar', sub: biggest('expense')?.note || biggest('expense')?.category, value: biggest('expense')?.amount },
    { label: 'Segmen tersering', sub: frequent && `${frequent.name}, ${frequent.count} transaksi`, value: frequent?.total },
    { label: 'Segmen terboros', sub: costly?.name, value: costly?.total },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Cash Flow</h1>
          <p className="text-sm text-slate-500">Pantau pemasukan dan pengeluaranmu.</p>
        </div>
        <Link to="/report" className="btn-secondary flex items-center gap-2 !py-2 text-sm"><FileText size={16} /> Buka Reports</Link>
        <Link to="/budget" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"><Plus size={16} /> Atur anggaran</Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-12"><CashflowChart items={items} /></div>

        <section className="card flex flex-col gap-3 xl:col-span-5">
          <b>Transaksi utama</b>
          {top.map((t) => (
            <div key={t.label} className="flex items-center gap-2 rounded-xl border border-slate-200 p-3">
              <div className="mr-auto">
                <p className="text-sm font-medium">{t.label}</p>
                <p className="text-xs text-slate-400">{t.sub || 'Belum ada'}</p>
              </div>
              <b className="text-sm">{rupiah(t.value ?? 0)}</b>
              <ChevronRight size={16} className="text-slate-400" />
            </div>
          ))}
        </section>

        <div className="xl:col-span-7"><RecentTable items={items} /></div>

        <section className="card space-y-3 xl:col-span-12">
          <b className="flex items-center gap-2"><Sparkles size={18} className="text-amber-300" /> Insight</b>
          {insights(current, previous).map((i) => (
            <div key={i.title} className="rounded-xl bg-slate-50 p-3">
              <p className="font-semibold text-brand">{i.title}</p>
              <p className="text-sm text-slate-600">{i.text}</p>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
