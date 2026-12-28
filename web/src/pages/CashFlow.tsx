import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, FileText, Plus, Sparkles, Target } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import CashflowChart from '../components/CashflowChart'
import Notifications from '../components/Notifications'
import RecentTable from '../components/RecentTable'
import { api } from '../lib/api'
import { rupiah, type Transaction } from '../lib/types'

const sum = (list: Transaction[], type: Transaction['type']) =>
  list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0)

const inMonth = (t: Transaction, month: Date) => {
  const d = new Date(t.date)
  return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear()
}

function downloadCsv(items: Transaction[]) {
  // Tanda ' mencegah teks dijalankan sebagai rumus di spreadsheet.
  const cell = (v: string | number) => {
    const s = String(v)
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`
  }
  const rows = [['Tanggal', 'Jenis', 'Kategori', 'Catatan', 'Jumlah'], ...items.map((t) => [t.date, t.type, t.category, t.note, t.amount])]
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }))
  link.download = 'g-flow-report.csv'
  link.click()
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

  const balance = sum(items, 'income') - sum(items, 'expense')
  const net = sum(current, 'income') - sum(current, 'expense')
  const diff = net - (sum(previous, 'income') - sum(previous, 'expense'))
  const startBalance = balance - net
  const change = startBalance ? (net / Math.abs(startBalance)) * 100 : null

  const trend: { day: number; Masuk: number; Keluar: number }[] = []
  let income = 0
  let expense = 0
  for (let day = 1; day <= now.getDate(); day++) {
    const today = current.filter((t) => new Date(t.date).getDate() === day)
    income += sum(today, 'income')
    expense += sum(today, 'expense')
    trend.push({ day, Masuk: income, Keluar: expense })
  }

  const biggest = (type: Transaction['type']) => current.filter((t) => t.type === type).sort((a, b) => b.amount - a.amount)[0]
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

  const quick = 'flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 py-3 text-sm font-semibold text-brand hover:bg-slate-200'

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Cash Flow</h1>
          <p className="text-sm text-slate-500">Pantau pemasukan dan pengeluaranmu.</p>
        </div>
        <button onClick={() => downloadCsv(items)} className="btn-secondary flex items-center gap-2 !py-2 text-sm"><FileText size={16} /> Buat laporan</button>
        <Link to="/budget" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"><Plus size={16} /> Atur anggaran</Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <Notifications data={items} />

      <div className="grid gap-4 xl:grid-cols-12">
        <section className="card flex flex-col justify-between gap-8 xl:col-span-3">
          <b>Saldo saat ini</b>
          <div>
            <p className="text-3xl font-bold">{rupiah(balance)}</p>
            <p className="text-sm text-slate-500">
              {change === null ? 'Dari semua transaksi' : `${change >= 0 ? '↗ +' : '↘ '}${change.toFixed(1)}% bulan ini`}
            </p>
          </div>
        </section>

        <section className="card grid gap-4 sm:grid-cols-2 xl:col-span-6">
          <div className="flex flex-col justify-between gap-8">
            <b>Arus kas bersih</b>
            <div>
              <p className={`text-3xl font-bold ${net < 0 ? 'text-red-600' : 'text-brand'}`}>{net >= 0 && '+'}{rupiah(net)}</p>
              <p className="text-sm text-slate-500">{rupiah(Math.abs(diff))} {diff >= 0 ? 'lebih baik' : 'lebih buruk'} dari bulan lalu</p>
            </div>
          </div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <XAxis dataKey="day" hide />
                <Tooltip formatter={(v) => rupiah(Number(v))} labelFormatter={(d) => `Tanggal ${d}`} />
                <Area type="monotone" dataKey="Masuk" stroke="#1f5560" fill="#1f5560" fillOpacity={0.12} />
                <Area type="monotone" dataKey="Keluar" stroke="#dc2626" fill="#dc2626" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card space-y-3 xl:col-span-3">
          <b>Akses cepat</b>
          <Link to="/budget" className={quick}><ArrowUpRight size={16} /> Tambah pemasukan</Link>
          <Link to="/budget" className={quick}><ArrowDownLeft size={16} /> Tambah pengeluaran</Link>
          <Link to="/savings" className={quick}><Target size={16} /> Lihat wishlist</Link>
        </section>

        <div className="xl:col-span-8"><CashflowChart items={items} /></div>

        <section className="card flex flex-col gap-3 xl:col-span-4">
          <b>Top Transactions</b>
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
          <Link to="/cashflow" className="mt-auto rounded-xl bg-brand py-3 text-center text-sm font-semibold text-white">Lihat semua →</Link>
        </section>

        <div className="xl:col-span-8"><RecentTable items={items} /></div>

        <section className="space-y-3 rounded-2xl bg-brand p-5 text-white xl:col-span-4">
          <b className="flex items-center gap-2"><Sparkles size={18} className="text-amber-300" /> Insight</b>
          {insights(current, previous).map((i) => (
            <div key={i.title} className="rounded-xl bg-white/10 p-3">
              <p className="font-semibold text-amber-200">{i.title}</p>
              <p className="text-sm text-white/80">{i.text}</p>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
