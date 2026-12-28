import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, FileText, PiggyBank, Plus, ReceiptText, Sparkles, Target, Wallet } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Notifications from '../components/Notifications'
import { api } from '../lib/api'
import { rupiah, type Period, type PeriodDetail, type Transaction } from '../lib/types'

type Invoice = {
  id: number
  due_date: string
  status: 'open' | 'paid'
  type: 'payable' | 'receivable'
  amount: number
}

type WeekPoint = {
  day: string
  income: number
  expense: number
}

const total = (items: Transaction[], type: Transaction['type']) =>
  items.filter((item) => item.type === type).reduce(
    (sum, item) => sum + (type === 'expense' ? Math.abs(item.amount) : item.amount),
    0,
  )

const localDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export default function Dashboard() {
  const [now] = useState(() => new Date())
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [period, setPeriod] = useState<PeriodDetail>()
  const [errors, setErrors] = useState({ transactions: '', invoices: '', budget: '' })

  useEffect(() => {
    let cancelled = false

    async function load() {
      const [transactionResult, periodResult, invoiceResult] = await Promise.allSettled([
        api<Transaction[]>('/transactions'),
        api<Period[]>('/periods'),
        api<Invoice[]>('/invoices'),
      ])
      if (cancelled) return

      if (transactionResult.status === 'fulfilled') {
        setTransactions(transactionResult.value)
      } else {
        setErrors((current) => ({
          ...current,
          transactions: transactionResult.reason instanceof Error ? transactionResult.reason.message : 'Transaksi gagal dimuat.',
        }))
      }

      if (invoiceResult.status === 'fulfilled') {
        setInvoices(invoiceResult.value)
      } else {
        setErrors((current) => ({
          ...current,
          invoices: invoiceResult.reason instanceof Error ? invoiceResult.reason.message : 'Invoice gagal dimuat.',
        }))
      }

      if (periodResult.status === 'rejected') {
        setErrors((current) => ({
          ...current,
          budget: periodResult.reason instanceof Error ? periodResult.reason.message : 'Anggaran gagal dimuat.',
        }))
        return
      }

      const currentPeriod = periodResult.value.find(
        (item) => item.month === now.getMonth() + 1 && item.year === now.getFullYear(),
      )
      if (!currentPeriod) return

      try {
        const detail = await api<PeriodDetail>(`/periods/${currentPeriod.id}`)
        if (!cancelled) setPeriod(detail)
      } catch (error) {
        if (!cancelled) {
          setErrors((current) => ({
            ...current,
            budget: error instanceof Error ? error.message : 'Anggaran gagal dimuat.',
          }))
        }
      }
    }

    load()
    return () => { cancelled = true }
  }, [now])

  const monthTransactions = transactions.filter((item) => {
    const date = new Date(item.date)
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  })
  const income = total(monthTransactions, 'income')
  const expenses = total(monthTransactions, 'expense')
  const balance = total(transactions, 'income') - total(transactions, 'expense')
  const allocated = period?.total_allocated ?? 0
  const spent = (period?.period.budgets ?? [])
    .flatMap((budget) => budget.expenses ?? [])
    .reduce((sum, expense) => sum + Math.abs(expense.amount), 0)
  const remaining = allocated - spent
  const budgetPercent = allocated > 0 ? Math.round((spent / allocated) * 100) : 0
  const savingsRate = income > 0 ? Math.round(((income - expenses) / income) * 100) : undefined
  const openInvoices = invoices.filter((invoice) => invoice.status === 'open')
  const paidInvoices = invoices.filter((invoice) => invoice.status === 'paid')
  const today = localDateKey(now)
  const overdueInvoices = openInvoices.filter((invoice) => invoice.due_date.slice(0, 10) < today)
  const payableTotal = openInvoices
    .filter((invoice) => invoice.type === 'payable')
    .reduce((sum, invoice) => sum + invoice.amount, 0)
  const receivableTotal = openInvoices
    .filter((invoice) => invoice.type === 'receivable')
    .reduce((sum, invoice) => sum + invoice.amount, 0)

  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const weekData: WeekPoint[] = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart)
    date.setDate(weekStart.getDate() + index)
    const key = localDateKey(date)
    const dayItems = transactions.filter((item) => localDateKey(new Date(item.date)) === key)
    return {
      day: date.toLocaleDateString('id-ID', { weekday: 'short' }),
      income: total(dayItems, 'income'),
      expense: total(dayItems, 'expense'),
    }
  })
  const hasWeekData = weekData.some((day) => day.income > 0 || day.expense > 0)

  const recent = [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5)
  const monthLabel = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500">Ringkasan keuanganmu · {monthLabel}</p>
        </div>
        <Link to="/report" className="btn-secondary flex items-center gap-2 !py-2 text-sm">
          <FileText size={16} /> Buat laporan
        </Link>
        <Link to="/invoices" className="btn-primary flex items-center gap-2 !py-2 text-sm">
          <Plus size={16} /> Tambah invoice
        </Link>
      </div>

      <Notifications data={transactions} />

      <section className="card space-y-3 !p-4 sm:!p-5">
        <div>
          <h2 className="font-bold">Mulai cepat</h2>
          <p className="text-sm text-slate-500">Akses fitur utama untuk mengelola keuanganmu.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <Link to="/cashflow" className="group flex min-h-24 items-center gap-3 rounded-xl bg-brand p-4 text-white transition hover:bg-brand-hover">
            <span className="rounded-lg bg-white/15 p-2"><BarChart3 size={20} /></span>
            <span className="mr-auto min-w-0"><b className="block text-sm">Pantau Cash Flow</b><span className="block text-xs text-white/75">Lihat pemasukan dan pengeluaran</span></span>
            <ArrowRight size={17} className="transition group-hover:translate-x-1" />
          </Link>
          <Link to="/budget" className="group flex min-h-24 items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-brand/40 hover:bg-slate-50">
            <span className="rounded-lg bg-amber-50 p-2 text-amber-700"><Target size={20} /></span>
            <span className="mr-auto min-w-0"><b className="block text-sm">Atur anggaran</b><span className="block text-xs text-slate-500">Kelola alokasi bulan ini</span></span>
            <ArrowRight size={17} className="text-slate-400 transition group-hover:translate-x-1" />
          </Link>
          <Link to="/upcoming" className="group flex min-h-24 items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-brand/40 hover:bg-slate-50">
            <span className="rounded-lg bg-sky-50 p-2 text-sky-700"><CalendarDays size={20} /></span>
            <span className="mr-auto min-w-0"><b className="block text-sm">Jadwal pembayaran</b><span className="block text-xs text-slate-500">Cek pengingat yang akan datang</span></span>
            <ArrowRight size={17} className="text-slate-400 transition group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <section className="card space-y-3 xl:col-span-5">
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-slate-200 p-2 text-brand"><BarChart3 size={18} /></span>
            <h2 className="mr-auto font-semibold">Cash Flow minggu ini</h2>
            <Link to="/cashflow" aria-label="Lihat Cash Flow" className="text-slate-400 hover:text-brand"><ArrowRight size={18} /></Link>
          </div>
          <div>
            <p className="text-xs text-slate-500">Saldo keseluruhan</p>
            <p className="text-2xl font-bold">{errors.transactions ? '—' : rupiah(balance)}</p>
          </div>
          {errors.transactions ? (
            <p role="alert" className="py-12 text-center text-sm text-red-600">{errors.transactions}</p>
          ) : !hasWeekData ? (
            <p className="flex h-48 items-center justify-center text-sm text-slate-500">Belum ada transaksi minggu ini.</p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis tickFormatter={(value) => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(value)} tickLine={false} axisLine={false} fontSize={10} />
                  <Tooltip formatter={(value) => rupiah(Number(value))} />
                  <Bar dataKey="expense" name="Pengeluaran" fill="#1f5560" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="income" name="Pemasukan" fill="#a8cbd0" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-sm bg-brand" /> Pengeluaran</span>
            <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-sm bg-[#a8cbd0]" /> Pemasukan</span>
            <span className="ml-auto text-slate-500">Bulan ini: {monthLabel}</span>
          </div>
        </section>

        <div className="grid gap-4 xl:col-span-7">
          <section className="card space-y-4">
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-slate-200 p-2 text-brand"><ReceiptText size={18} /></span>
              <h2 className="mr-auto font-semibold">Ringkasan invoice</h2>
              <Link to="/invoices" className="text-sm font-medium text-brand hover:underline">Lihat semua</Link>
            </div>
            {errors.invoices ? (
              <p role="alert" className="py-5 text-center text-sm text-red-600">{errors.invoices}</p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div><p className="text-xs text-slate-500">Total invoice</p><p className="mt-1 text-2xl font-bold">{invoices.length}</p></div>
                  <div><p className="text-xs text-slate-500">Belum dibayar</p><p className="mt-1 font-semibold">{rupiah(payableTotal)}</p></div>
                  <div><p className="text-xs text-slate-500">Belum ditagih</p><p className="mt-1 font-semibold text-emerald-700">{rupiah(receivableTotal)}</p></div>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${paidInvoices.length} lunas, ${openInvoices.length} belum lunas, ${overdueInvoices.length} terlambat`}>
                  {paidInvoices.length > 0 && <span className="bg-emerald-400" style={{ width: `${(paidInvoices.length / invoices.length) * 100}%` }} />}
                  {openInvoices.length > overdueInvoices.length && <span className="bg-amber-400" style={{ width: `${((openInvoices.length - overdueInvoices.length) / invoices.length) * 100}%` }} />}
                  {overdueInvoices.length > 0 && <span className="bg-red-300" style={{ width: `${(overdueInvoices.length / invoices.length) * 100}%` }} />}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{paidInvoices.length} lunas</span>
                  <span>{openInvoices.length - overdueInvoices.length} belum jatuh tempo</span>
                  <span className={overdueInvoices.length ? 'font-medium text-red-600' : ''}>{overdueInvoices.length} terlambat</span>
                </div>
              </>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="card flex flex-col justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-slate-200 p-2 text-brand"><PiggyBank size={18} /></span>
                <h2 className="font-semibold">Performa anggaran</h2>
              </div>
              {errors.budget ? (
                <p role="alert" className="text-sm text-red-600">{errors.budget}</p>
              ) : period ? (
                <>
                  <div><p className="text-xl font-bold">{rupiah(Math.max(remaining, 0))}<span className="text-sm font-normal text-slate-400"> / {rupiah(allocated)}</span></p><p className="text-xs text-slate-500">Sisa anggaran bulan ini</p></div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${budgetPercent > 100 ? 'bg-red-500' : budgetPercent > 80 ? 'bg-amber-500' : 'bg-brand'}`} style={{ width: `${Math.min(budgetPercent, 100)}%` }} /></div>
                  <p className="text-xs text-slate-500">{rupiah(spent)} terpakai · {budgetPercent}%</p>
                </>
              ) : (
                <div><p className="font-semibold">Belum ada anggaran</p><Link to="/budget" className="mt-1 inline-block text-sm font-medium text-brand hover:underline">Atur anggaran <ArrowRight className="inline" size={14} /></Link></div>
              )}
            </section>

            <section className="card flex flex-col justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-slate-200 p-2 text-brand"><Sparkles size={18} /></span>
                <h2 className="font-semibold">Rasio tabungan</h2>
              </div>
              <div>
                <p className={`text-3xl font-bold ${savingsRate !== undefined && savingsRate < 0 ? 'text-red-600' : ''}`}>{savingsRate === undefined ? '—' : `${savingsRate}%`}</p>
                <p className="mt-1 text-xs text-slate-500">{errors.transactions ? 'Data transaksi belum tersedia.' : savingsRate === undefined ? 'Catat pemasukan untuk melihat rasio.' : `Dari pemasukan bulan ${now.toLocaleDateString('id-ID', { month: 'long' })}.`}</p>
              </div>
              <Link to="/report" className="text-xs font-medium text-brand hover:underline">Lihat analisis <ArrowRight className="inline" size={13} /></Link>
            </section>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-slate-200 p-2 text-brand"><Wallet size={18} /></span>
          <h2 className="mr-auto font-semibold">Ringkasan transaksi</h2>
          <Link to="/cashflow" className="text-sm font-medium text-brand hover:underline">Semua transaksi <ArrowRight className="inline" size={14} /></Link>
        </div>
        {errors.transactions ? (
          <p role="alert" className="py-5 text-center text-sm text-red-600">{errors.transactions}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="text-slate-500">
                <tr>{['Transaksi', 'Tanggal', 'Kategori', 'Jumlah', 'Status'].map((heading) => <th key={heading} className="py-2 font-medium">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {recent.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-3"><span className={`mr-2 inline-flex rounded-lg p-2 align-middle ${item.type === 'income' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{item.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><span className="font-medium">{item.note || item.category}</span></td>
                    <td>{new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td><span className="rounded-lg border border-slate-200 px-2 py-1 text-xs">{item.category}</span></td>
                    <td className={item.type === 'income' ? 'font-medium text-emerald-700' : 'font-medium text-red-600'}>{item.type === 'income' ? '+' : '-'}{rupiah(Math.abs(item.amount))}</td>
                    <td><span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">Tercatat</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!recent.length && <p className="py-5 text-center text-sm text-slate-500">Belum ada transaksi.</p>}
          </div>
        )}
      </section>
    </>
  )
}
