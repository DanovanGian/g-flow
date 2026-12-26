import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { rupiah, type Budget } from '../lib/types'
import ExpenseRow from './ExpenseRow'
import Modal from './Modal'
import MoneyInput from './MoneyInput'

type Expense = { id: number; amount: number; note: string; proof_url: string | null; no_proof_reason: string | null }
type Props = { budget: Budget; name?: string; open: boolean; onSaved: () => Promise<void>; onEdit: () => void }

export default function BudgetCard({ budget, name, open, onSaved, onEdit }: Props) {
  const [modal, setModal] = useState<'add' | 'detail'>()
  const [history, setHistory] = useState<Expense[]>([])
  const [hasProof, setHasProof] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const spent = (budget.expenses ?? []).reduce((sum, x) => sum + x.amount, 0)
  const rest = budget.allocated - spent
  const percent = Math.round((spent / budget.allocated) * 100)
  const color = percent >= 100 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'

  const loadHistory = async () => setHistory(await api<Expense[]>(`/budgets/${budget.id}/expenses`))

  function show(next: 'add' | 'detail') {
    setError('')
    setHasProof(true)
    setModal(next)
    if (next === 'detail') loadHistory().catch((err: Error) => setError(err.message))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = new FormData(e.currentTarget)
    setError('')
    setLoading(true)
    try {
      await api(`/budgets/${budget.id}/expenses`, { method: 'POST', body })
      await onSaved()
      setModal(undefined)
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

  const tab = (active: boolean) =>
    `flex-1 rounded-lg py-2 text-sm font-medium ${active ? 'bg-white shadow' : 'text-slate-500'}`

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <b>{name}</b>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{percent}%</span>
      </div>
      <p className={`text-2xl font-bold ${rest < 0 ? 'text-red-600' : ''}`}>
        {rupiah(Math.abs(rest))} <span className="text-sm font-normal text-slate-500">{rest < 0 ? 'lewat jatah' : 'tersisa'}</span>
      </p>
      <div className="h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <p className="text-xs text-slate-500">{rupiah(spent)} terpakai dari {rupiah(budget.allocated)}</p>
      <div className="flex gap-2">
        {open && <button onClick={() => show('add')} className="btn-primary flex-1 !py-2 text-sm">+ Catat</button>}
        <button onClick={() => show('detail')} className="btn-secondary flex-1 !py-2 text-sm">Riwayat</button>
      </div>

      {modal === 'add' && (
        <Modal title={`Pengeluaran ${name}`} onClose={() => setModal(undefined)}>
          <form onSubmit={handleSubmit} className="space-y-3">
            <MoneyInput name="amount" />
            <input name="note" placeholder="Untuk apa?" className="input" />
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              <button type="button" onClick={() => setHasProof(true)} className={tab(hasProof)}>Ada bukti</button>
              <button type="button" onClick={() => setHasProof(false)} className={tab(!hasProof)}>Tanpa bukti</button>
            </div>
            {hasProof
              ? <input key="file" name="proof" type="file" required accept="image/jpeg,image/png,application/pdf" className="input text-sm" />
              : <input key="reason" name="no_proof_reason" required placeholder="Alasannya (mis. parkir)" className="input" />}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={loading} className="btn-primary w-full">{loading ? 'Menyimpan...' : 'Simpan'}</button>
          </form>
        </Modal>
      )}

      {modal === 'detail' && (
        <Modal title={`Riwayat ${name}`} onClose={() => setModal(undefined)}>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {!history.length && <p className="py-4 text-center text-sm text-slate-500">Belum ada pengeluaran.</p>}
          {history.map((x) => (
            <ExpenseRow key={x.id} expense={x} open={open} onProof={showProof} onChanged={async () => { await loadHistory(); await onSaved() }} />
          ))}
          {open && (
            <button onClick={() => { setModal(undefined); onEdit() }} className="btn-secondary mt-4 w-full">Ubah jatah</button>
          )}
        </Modal>
      )}
    </section>
  )
}
