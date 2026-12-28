import { useCallback, useEffect, useState, type FormEvent } from 'react'
import BudgetCard from '../components/BudgetCard'
import IncomeList from '../components/IncomeList'
import Modal from '../components/Modal'
import MoneyInput from '../components/MoneyInput'
import { api } from '../lib/api'
import { rupiah, type Period, type PeriodDetail, type Segment } from '../lib/types'

type ModalState = { type: 'income' } | { type: 'budget'; choice: string; allocated?: number }

const monthName = (p: { month: number; year: number }) =>
  new Date(p.year, p.month - 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })

export default function Budget() {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState<number>()
  const [segments, setSegments] = useState<Segment[]>([])
  const [detail, setDetail] = useState<PeriodDetail>()
  const [modal, setModal] = useState<ModalState>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const fail = (err: unknown) => setError((err as Error).message)

  const reload = useCallback(async () => {
    const [p, s] = await Promise.all([api<Period[]>('/periods'), api<Segment[]>('/segments')])
    setPeriods(p)
    setSegments(s)
    const id = periodId ?? p[0]?.id
    if (id) {
      setPeriodId(id)
      setDetail(await api<PeriodDetail>(`/periods/${id}`))
    }
  }, [periodId])

  useEffect(() => {
    reload().catch(fail)
  }, [reload])

  async function run(action: () => Promise<unknown>) {
    setError('')
    setSaving(true)
    try {
      await action()
      await reload()
      setModal(undefined)
    } catch (err) {
      fail(err)
      reload().catch(fail)
    } finally {
      setSaving(false)
    }
  }

  function submit(e: FormEvent<HTMLFormElement>, action: (data: Record<string, string>) => Promise<unknown>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    run(() => action(data))
  }

  function openModal(next: ModalState) {
    setError('')
    setModal(next)
  }

  const now = new Date()
  const current = { month: now.getMonth() + 1, year: now.getFullYear() }
  const hasCurrent = periods.some((p) => p.month === current.month && p.year === current.year)
  const open = detail?.period.status === 'open'
  const budgets = detail?.period.budgets ?? []
  const active = segments.filter((s) => s.is_active)
  const spent = budgets.flatMap((b) => b.expenses ?? []).reduce((sum, x) => sum + x.amount, 0)

  function addBudget() {
    const free = active.find((s) => !budgets.some((b) => b.segment_id === s.id))
    openModal({ type: 'budget', choice: free ? String(free.id) : 'new' })
  }

  const createPeriod = () => run(async () => {
    const p = await api<Period>('/periods', { method: 'POST', body: JSON.stringify(current) })
    setPeriodId(p.id)
  })

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Anggaran</h1>
          <p className="text-sm text-slate-500">Atur pemasukan, alokasi, dan pengeluaran per periode.</p>
        </div>
        {periods.length > 0 && (
          <div className="flex items-center gap-2">
            <select value={periodId ?? ''} onChange={(e) => setPeriodId(Number(e.target.value))} className="input !w-auto !py-2 font-semibold">
              {periods.map((p) => <option key={p.id} value={p.id}>{monthName(p)}</option>)}
            </select>
            {detail && !open && <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold">Sudah ditutup</span>}
          </div>
        )}
      </div>

      {error && !modal && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {!hasCurrent && (
        <section className="card text-center">
          <p className="mb-3">Belum ada anggaran untuk {monthName(current)}.</p>
          <button onClick={createPeriod} className="btn-primary">Mulai bulan ini</button>
        </section>
      )}

      {detail && (
        <>
          <section className="rounded-2xl bg-brand p-6 text-white shadow-sm">
            <p className="text-sm text-white/80">Sisa anggaran</p>
            <p className="text-4xl font-bold">{rupiah(detail.total_allocated - spent)}</p>
            <div className="mt-5 grid grid-cols-3 gap-2 text-sm">
              <div><p className="text-white/80">Pemasukan</p><b>{rupiah(detail.total_income)}</b></div>
              <div><p className="text-white/80">Terpakai</p><b>{rupiah(spent)}</b></div>
              <div><p className="text-white/80">Belum dibagi</p><b>{rupiah(detail.unallocated)}</b></div>
            </div>
          </section>

          {open && (
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => openModal({ type: 'income' })} className="btn-secondary">+ Pemasukan</button>
              <button onClick={addBudget} disabled={!detail.total_income} className="btn-primary">+ Jatah segmen</button>
            </div>
          )}

          {!budgets.length && (
            <p className="card text-center text-sm text-slate-500">
              {detail.total_income ? 'Sekarang bagi uangmu ke segmen.' : 'Mulai dengan mencatat pemasukan.'}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {budgets.map((b) => (
              <BudgetCard
                key={b.id}
                budget={b}
                name={segments.find((s) => s.id === b.segment_id)?.name}
                open={open}
                onSaved={reload}
                onEdit={() => openModal({ type: 'budget', choice: String(b.segment_id), allocated: b.allocated })}
              />
            ))}
          </div>

          <IncomeList incomes={detail.period.incomes ?? []} open={open} onChanged={reload} />

          {open && (
            <button
              onClick={() => confirm('Tutup bulan ini? Tindakan ini tidak bisa dibatalkan.')
                && run(() => api(`/periods/${periodId}/close`, { method: 'POST' }))}
              className="w-full py-3 text-sm font-medium text-red-600"
            >
              Tutup bulan
            </button>
          )}
        </>
      )}

      {modal?.type === 'income' && (
        <Modal title="Tambah pemasukan" onClose={() => setModal(undefined)}>
          <form
            className="space-y-3"
            onSubmit={(e) => submit(e, (d) =>
              api(`/periods/${periodId}/incomes`, {
                method: 'POST',
                body: JSON.stringify({ amount: Number(d.amount), note: d.note }),
              }))}
          >
            <MoneyInput name="amount" />
            <input name="note" placeholder="Sumber (mis. uang bulanan)" className="input" />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={saving} className="btn-primary w-full">Simpan</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'budget' && detail && (
        <Modal title="Atur jatah" onClose={() => setModal(undefined)}>
          <form
            className="space-y-3"
            onSubmit={(e) => submit(e, async (d) => {
              let segmentId = Number(modal.choice)
              if (modal.choice === 'new') {
                const s = await api<Segment>('/segments', { method: 'POST', body: JSON.stringify({ name: d.name }) })
                segmentId = s.id
                setModal({ ...modal, choice: String(s.id) })
              }
              await api(`/periods/${periodId}/budgets`, {
                method: 'PUT',
                body: JSON.stringify({ segment_id: segmentId, allocated: Number(d.allocated) }),
              })
            })}
          >
            <select value={modal.choice} onChange={(e) => setModal({ ...modal, choice: e.target.value })} className="input">
              {active.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value="new">+ Segmen baru</option>
            </select>
            {modal.choice === 'new' && <input name="name" required maxLength={50} placeholder="Nama segmen (mis. Makan)" className="input" />}
            <MoneyInput name="allocated" defaultValue={modal.allocated} />
            <p className="text-sm text-slate-500">Belum dibagi: {rupiah(detail.unallocated)}</p>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={saving} className="btn-primary w-full">Simpan</button>
          </form>
        </Modal>
      )}
    </>
  )
}
