import { useEffect, useState, type FormEvent } from 'react'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '../lib/api'
import { getOpenBudgetOptions, type OpenBudgetOption } from '../lib/openBudgets'
import { rupiah } from '../lib/types'

type Payment = {
  id: number
  title: string
  amount: number
  due_date: string
  frequency: 'once' | 'monthly'
  status: 'pending' | 'completed'
  note: string
  last_paid_at: string | null
}

type PaymentForm = {
  title: string
  amount: string
  due_date: string
  frequency: Payment['frequency']
  note: string
}

const control = 'input'
const dueDate = (item: Payment) => item.due_date.slice(0, 10)
function localToday() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const emptyForm = (): PaymentForm => ({ title: '', amount: '', due_date: localToday(), frequency: 'once', note: '' })
const isOverdue = (item: Payment, today: string) => item.status === 'pending' && dueDate(item) < today

export default function UpcomingPayments() {
  const [todayValue] = useState(localToday)
  const [items, setItems] = useState<Payment[]>([])
  const [form, setForm] = useState<PaymentForm>(emptyForm)
  const [editing, setEditing] = useState<number>()
  const [paying, setPaying] = useState<Payment>()
  const [budgetOptions, setBudgetOptions] = useState<OpenBudgetOption[]>([])
  const [budgetId, setBudgetId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [statusFilter, setStatusFilter] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [error, setError] = useState('')

  async function reload() {
    setItems(await api<Payment[]>('/upcoming-payments'))
  }

  useEffect(() => {
    let cancelled = false
    api<Payment[]>('/upcoming-payments')
      .then((data) => { if (!cancelled) setItems(data) })
      .catch((err: Error) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const pending = items.filter((item) => item.status === 'pending')
  const overdue = pending.filter((item) => isOverdue(item, todayValue))
  const dueSoon = pending.filter((item) => {
    const days = (new Date(`${dueDate(item)}T00:00:00`).getTime() - new Date(`${todayValue}T00:00:00`).getTime()) / 86400000
    return days >= 0 && days <= 7
  })
  const rows = items.filter((item) => statusFilter === 'all' || item.status === statusFilter)

  function startCreate() {
    setForm(emptyForm())
    setEditing(undefined)
    setShowForm(!showForm)
    setError('')
  }

  function startEdit(item: Payment) {
    setForm({
      title: item.title,
      amount: String(item.amount),
      due_date: dueDate(item),
      frequency: item.frequency,
      note: item.note,
    })
    setEditing(item.id)
    setShowForm(true)
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api(editing ? `/upcoming-payments/${editing}` : '/upcoming-payments', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      })
      await reload()
      setForm(emptyForm())
      setShowForm(false)
      setEditing(undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Jadwal pembayaran gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  async function preparePayment(item: Payment) {
    setError('')
    try {
      setBudgetOptions(await getOpenBudgetOptions())
      setBudgetId('')
      setPaying(item)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anggaran tidak dapat dimuat.')
    }
  }

  async function complete(item: Payment) {
    setCompleting(true)
    setError('')
    try {
      await api(`/upcoming-payments/${item.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ budget_id: Number(budgetId) }),
      })
      await reload()
      setPaying(undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pembayaran gagal diperbarui.')
    } finally {
      setCompleting(false)
    }
  }

  async function remove(item: Payment) {
    if (!confirm(`Hapus jadwal "${item.title}"?`)) return
    setError('')
    try {
      await api(`/upcoming-payments/${item.id}`, { method: 'DELETE' })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Jadwal gagal dihapus.')
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Upcoming Payments</h1>
          <p className="text-sm text-slate-500">
            Atur pengingat pembayaran rutin atau non-invoice; kelola dokumen tagihan di <Link to="/invoices" className="font-semibold text-brand">Invoices</Link>.
          </p>
        </div>
        <button onClick={startCreate} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
          <Plus size={16} /> Tambah jadwal
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {showForm && (
        <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
          <h2 className="font-bold sm:col-span-2">{editing ? 'Ubah jadwal pembayaran' : 'Jadwal pembayaran baru'}</h2>
          <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Nama tagihan (mis. Internet)" maxLength={100} required className={control} />
          <input type="number" min="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="Jumlah (Rp)" required className={control} />
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Tanggal jatuh tempo</span>
            <input type="date" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} required className={control} />
          </label>
          <select value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value as Payment['frequency'] })} className={control}>
            <option value="once">Sekali saja</option>
            <option value="monthly">Berulang setiap bulan</option>
          </select>
          <input value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Catatan (opsional)" maxLength={500} className={control} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => { setShowForm(false); setEditing(undefined) }} className="btn-secondary">Batal</button>
            <button disabled={saving} className="btn-primary">{saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Simpan jadwal'}</button>
          </div>
        </form>
      )}

      {paying && (
        <section className="card space-y-3">
          <h2 className="font-bold">Catat pembayaran · {paying.title}</h2>
          <p className="text-sm text-slate-500">Pilih anggaran untuk mencatat pengeluaran sebesar {rupiah(paying.amount)} ke Cash Flow.</p>
          {budgetOptions.length ? (
            <select value={budgetId} onChange={(event) => setBudgetId(event.target.value)} className={control}>
              <option value="">Pilih anggaran</option>
              {budgetOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          ) : (
            <p className="text-sm text-amber-700">Belum ada anggaran terbuka. <Link to="/budget" className="font-semibold underline">Buat anggaran terlebih dahulu.</Link></p>
          )}
          <div className="flex justify-end gap-2">
            <button onClick={() => setPaying(undefined)} className="btn-secondary">Batal</button>
            <button disabled={completing || !budgetId} onClick={() => complete(paying)} className="btn-primary">
              {completing ? 'Mencatat...' : 'Konfirmasi dibayar'}
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="card"><p className="text-sm text-slate-500">Pembayaran mendatang</p><p className="mt-2 text-2xl font-bold">{pending.length}</p></section>
        <section className="card"><p className="text-sm text-slate-500">Jatuh tempo 7 hari</p><p className="mt-2 text-2xl font-bold text-amber-600">{dueSoon.length}</p></section>
        <section className="card"><p className="text-sm text-slate-500">Terlambat</p><p className="mt-2 text-2xl font-bold text-red-600">{overdue.length}</p></section>
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-bold">Daftar pembayaran</h2>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="pending">Belum selesai</option>
            <option value="completed">Selesai</option>
            <option value="all">Semua</option>
          </select>
        </div>
        <p className="mt-2 text-xs text-slate-500">Saat pembayaran ditandai selesai, transaksi pengeluaran otomatis ditambahkan ke Cash Flow.</p>

        {loading ? <p className="py-6 text-center text-sm text-slate-500">Memuat jadwal...</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="text-slate-500">
                <tr>{['Pembayaran', 'Jatuh tempo berikutnya', 'Jumlah', 'Status', 'Aksi'].map((heading) => <th key={heading} className="py-2 font-medium">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-3"><b>{item.title}</b><p className="text-xs text-slate-500">{item.frequency === 'monthly' ? 'Berulang bulanan' : 'Sekali saja'}{item.note ? ` · ${item.note}` : ''}</p></td>
                    <td>{new Date(`${dueDate(item)}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
                    <td className="font-medium">{rupiah(item.amount)}</td>
                    <td>
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${item.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : isOverdue(item, todayValue) ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        {item.status === 'completed' ? 'Selesai' : isOverdue(item, todayValue) ? 'Terlambat' : 'Terjadwal'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        {item.status === 'pending' && (
                          <>
                            <button onClick={() => startEdit(item)} aria-label={`Ubah ${item.title}`} className="text-slate-500 hover:text-brand"><Pencil size={16} /></button>
                            <button onClick={() => preparePayment(item)} className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <Check size={14} /> Tandai dibayar
                            </button>
                          </>
                        )}
                        <button onClick={() => remove(item)} aria-label={`Hapus ${item.title}`} className="text-red-600"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="py-4 text-center text-sm text-slate-500">Belum ada jadwal pembayaran.</p>}
          </div>
        )}
      </section>
    </>
  )
}
