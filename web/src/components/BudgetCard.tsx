import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { rupiah, type Budget } from '../lib/types'

type Expense = { id: number; amount: number; note: string; proof_url: string | null; no_proof_reason: string | null }
type Props = { budget: Budget; name?: string; open: boolean; onSaved: () => Promise<void> }

const input = 'w-full rounded-lg border border-slate-300 px-3 py-2'

export default function BudgetCard({ budget, name, open, onSaved }: Props) {
  const [history, setHistory] = useState<Expense[]>()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const spent = (budget.expenses ?? []).reduce((sum, x) => sum + x.amount, 0)
  const percent = Math.round((spent / budget.allocated) * 100)
  const color = percent >= 100 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'

  const loadHistory = async () => setHistory(await api<Expense[]>(`/budgets/${budget.id}/expenses`))

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = new FormData(e.currentTarget)
    if (!(body.get('proof') as File).size) body.delete('proof')
    setError('')
    setLoading(true)
    try {
      await api(`/budgets/${budget.id}/expenses`, { method: 'POST', body })
      setAdding(false)
      if (history) await loadHistory()
      await onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function showProof(id: number) {
    const tab = window.open()
    const res = await fetch(`/api/expenses/${id}/proof`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
    if (!res.ok) {
      tab?.close()
      setError('Bukti tidak bisa dibuka')
      return
    }
    if (tab) tab.location.href = URL.createObjectURL(await res.blob())
  }

  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 shadow">
      <div className="flex justify-between">
        <b>{name}</b>
        <span>{percent}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <p className="text-sm text-slate-500">
        {rupiah(spent)} dari {rupiah(budget.allocated)}, sisa {rupiah(budget.allocated - spent)}
      </p>

      <div className="flex gap-4 text-sm font-medium text-emerald-600">
        {open && <button onClick={() => setAdding(!adding)}>+ Pengeluaran</button>}
        <button onClick={() => (history ? setHistory(undefined) : loadHistory())}>Riwayat</button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {adding && (
        <form onSubmit={handleSubmit} className="space-y-2">
          <input name="amount" type="number" min="1" placeholder="Jumlah" required className={input} />
          <input name="note" placeholder="Catatan" className={input} />
          <input name="proof" type="file" accept="image/jpeg,image/png,application/pdf" className={input} />
          <input name="no_proof_reason" placeholder="Alasan tanpa bukti (jika tidak ada file)" className={input} />
          <button disabled={loading} className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-50">
            Simpan
          </button>
        </form>
      )}

      {history?.map((x) => (
        <div key={x.id} className="flex justify-between border-t border-slate-100 pt-2 text-sm">
          <span>{x.note || 'Tanpa catatan'}: {rupiah(x.amount)}</span>
          {x.proof_url
            ? <button onClick={() => showProof(x.id)} className="text-emerald-600">Lihat bukti</button>
            : <span className="text-slate-400">{x.no_proof_reason}</span>}
        </div>
      ))}
    </section>
  )
}
