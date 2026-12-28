import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '../lib/api'
import { getOpenBudgetOptions, type OpenBudgetOption } from '../lib/openBudgets'
import { rupiah } from '../lib/types'

type Invoice = {
  id: number
  number: string
  party: string
  type: 'payable' | 'receivable'
  amount: number
  due_date: string
  status: 'open' | 'paid'
  note: string
}

type InvoiceForm = {
  number: string
  party: string
  type: Invoice['type']
  amount: string
  due_date: string
  note: string
}

function localToday() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const emptyForm = (): InvoiceForm => ({ number: '', party: '', type: 'payable', amount: '', due_date: localToday(), note: '' })
const control = 'input'

function dueDate(invoice: Invoice) {
  return invoice.due_date.slice(0, 10)
}

function isOverdue(invoice: Invoice, today: string) {
  return invoice.status === 'open' && dueDate(invoice) < today
}

export default function Invoices() {
  const [today] = useState(localToday)
  const [items, setItems] = useState<Invoice[]>([])
  const [form, setForm] = useState<InvoiceForm>(emptyForm)
  const [editing, setEditing] = useState<number>()
  const [paying, setPaying] = useState<Invoice>()
  const [budgetOptions, setBudgetOptions] = useState<OpenBudgetOption[]>([])
  const [budgetId, setBudgetId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function reload() {
    setItems(await api<Invoice[]>('/invoices'))
  }

  useEffect(() => {
    let cancelled = false
    api<Invoice[]>('/invoices')
      .then((data) => { if (!cancelled) setItems(data) })
      .catch((err: Error) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const openItems = items.filter((item) => item.status === 'open')
  const payable = openItems.filter((item) => item.type === 'payable').reduce((sum, item) => sum + item.amount, 0)
  const receivable = openItems.filter((item) => item.type === 'receivable').reduce((sum, item) => sum + item.amount, 0)
  const overdueCount = openItems.filter((item) => isOverdue(item, today)).length
  const rows = items.filter((item) => {
    const statusMatches = statusFilter === 'all'
      || (statusFilter === 'overdue' ? isOverdue(item, today) : item.status === statusFilter)
    return statusMatches && (typeFilter === 'all' || item.type === typeFilter)
  })

  function startCreate() {
    setForm(emptyForm())
    setEditing(undefined)
    setError('')
    setShowForm(true)
  }

  function startEdit(item: Invoice) {
    setForm({
      number: item.number,
      party: item.party,
      type: item.type,
      amount: String(item.amount),
      due_date: dueDate(item),
      note: item.note,
    })
    setEditing(item.id)
    setError('')
    setShowForm(true)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const body = JSON.stringify({ ...form, amount: Number(form.amount) })
      await api(editing ? `/invoices/${editing}` : '/invoices', {
        method: editing ? 'PUT' : 'POST',
        body,
      })
      await reload()
      setShowForm(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  async function markPaid(item: Invoice, selectedBudget?: number) {
    setSaving(true)
    setError('')
    try {
      await api(`/invoices/${item.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'paid', budget_id: selectedBudget }),
      })
      await reload()
      setPaying(undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice gagal ditandai lunas.')
    } finally {
      setSaving(false)
    }
  }

  async function preparePayment(item: Invoice) {
    setError('')
    setBudgetId('')
    if (item.type === 'receivable') {
      setPaying(item)
      return
    }
    try {
      setBudgetOptions(await getOpenBudgetOptions())
      setPaying(item)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anggaran tidak dapat dimuat.')
    }
  }

  async function remove(item: Invoice) {
    if (!confirm(`Hapus invoice ${item.number}?`)) return
    setError('')
    try {
      await api(`/invoices/${item.id}`, { method: 'DELETE' })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice gagal dihapus.')
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Invoices</h1>
          <p className="text-sm text-slate-500">Pantau tagihan yang perlu dibayar dan pemasukan yang perlu ditagih.</p>
        </div>
        <button onClick={startCreate} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
          <Plus size={16} /> Tambah invoice
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-slate-500">Tandai invoice lunas untuk mencatat pemasukan atau pengeluaran ke Cash Flow secara otomatis.</p>

      {showForm && (
        <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
          <h2 className="font-bold sm:col-span-2">{editing ? 'Ubah invoice' : 'Invoice baru'}</h2>
          <input value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value })} placeholder="Nomor invoice" maxLength={40} required className={control} />
          <input value={form.party} onChange={(event) => setForm({ ...form, party: event.target.value })} placeholder="Nama klien atau vendor" maxLength={100} required className={control} />
          <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as Invoice['type'] })} className={control}>
            <option value="payable">Tagihan yang harus dibayar</option>
            <option value="receivable">Tagihan yang harus ditagih</option>
          </select>
          <input type="number" min="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="Jumlah (Rp)" required className={control} />
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Jatuh tempo</span>
            <input type="date" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} required className={control} />
          </label>
          <input value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Catatan (opsional)" maxLength={500} className={control} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Batal</button>
            <button disabled={saving} className="btn-primary">{saving ? 'Menyimpan...' : 'Simpan invoice'}</button>
          </div>
        </form>
      )}

      {paying && (
        <section className="card space-y-3">
          <h2 className="font-bold">{paying.type === 'payable' ? 'Catat pembayaran' : 'Catat penerimaan'} · {paying.number}</h2>
          <p className="text-sm text-slate-500">{paying.type === 'payable' ? 'Pilih anggaran untuk mengategorikan pengeluaran.' : 'Pemasukan akan dicatat pada periode yang sedang berjalan.'}</p>
          {paying.type === 'payable' && (budgetOptions.length ? (
            <select value={budgetId} onChange={(event) => setBudgetId(event.target.value)} className={control}>
              <option value="">Pilih anggaran</option>
              {budgetOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          ) : (
            <p className="text-sm text-amber-700">Belum ada anggaran terbuka. <Link to="/budget" className="font-semibold underline">Buat anggaran terlebih dahulu.</Link></p>
          ))}
          <div className="flex justify-end gap-2">
            <button onClick={() => setPaying(undefined)} className="btn-secondary">Batal</button>
            <button
              disabled={saving || (paying.type === 'payable' && !budgetId)}
              onClick={() => markPaid(paying, budgetId ? Number(budgetId) : undefined)}
              className="btn-primary"
            >
              {saving ? 'Mencatat...' : 'Konfirmasi lunas'}
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="card">
          <p className="text-sm text-slate-500">Tagihan belum dibayar</p>
          <p className="mt-2 text-2xl font-bold">{rupiah(payable)}</p>
        </section>
        <section className="card">
          <p className="text-sm text-slate-500">Pemasukan belum ditagih</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{rupiah(receivable)}</p>
        </section>
        <section className="card">
          <p className="text-sm text-slate-500">Invoice terlambat</p>
          <p className="mt-2 text-2xl font-bold text-red-600">{overdueCount}</p>
        </section>
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-bold">Daftar invoice</h2>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="all">Semua status</option>
            <option value="open">Belum lunas</option>
            <option value="overdue">Terlambat</option>
            <option value="paid">Lunas</option>
          </select>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="all">Semua jenis</option>
            <option value="payable">Perlu dibayar</option>
            <option value="receivable">Perlu ditagih</option>
          </select>
        </div>

        {loading ? <p className="py-6 text-center text-sm text-slate-500">Memuat invoice...</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead className="text-slate-500">
                <tr>{['Nomor / pihak', 'Jenis', 'Jatuh tempo', 'Jumlah', 'Status', 'Aksi'].map((heading) => <th key={heading} className="py-2 font-medium">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-3"><b>{item.number}</b><p className="text-xs text-slate-500">{item.party}{item.note ? ` · ${item.note}` : ''}</p></td>
                    <td>{item.type === 'payable' ? 'Perlu dibayar' : 'Perlu ditagih'}</td>
                    <td>{new Date(`${dueDate(item)}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
                    <td className="font-medium">{rupiah(item.amount)}</td>
                    <td>
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${item.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : isOverdue(item, today) ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        {item.status === 'paid' ? 'Lunas' : isOverdue(item, today) ? 'Terlambat' : 'Belum lunas'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        {item.status === 'open' ? (
                          <>
                            <button onClick={() => startEdit(item)} aria-label={`Ubah ${item.number}`} className="text-slate-500 hover:text-brand"><Pencil size={16} /></button>
                            <button onClick={() => preparePayment(item)} className="text-xs font-medium text-brand">
                              {item.type === 'payable' ? 'Tandai dibayar' : 'Tandai diterima'}
                            </button>
                            <button onClick={() => remove(item)} aria-label={`Hapus ${item.number}`} className="text-red-600"><Trash2 size={16} /></button>
                          </>
                        ) : (
                          <Link to="/cashflow" className="text-xs font-medium text-brand">Lihat transaksi</Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="py-4 text-center text-sm text-slate-500">Belum ada invoice untuk filter ini.</p>}
          </div>
        )}
      </section>
    </>
  )
}
