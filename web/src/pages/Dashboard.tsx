import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../lib/api'
import { rupiah, type Period, type PeriodDetail, type Segment } from '../lib/types'

const input = 'rounded-lg border border-slate-300 bg-white px-3 py-2'
const button = 'rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white'
const card = 'rounded-2xl bg-white p-4 shadow'

export default function Dashboard() {
  const navigate = useNavigate()
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState<number>()
  const [segments, setSegments] = useState<Segment[]>([])
  const [detail, setDetail] = useState<PeriodDetail>()
  const [error, setError] = useState('')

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
    try {
      await action()
      await reload()
    } catch (err) {
      fail(err)
    }
  }

  function submit(e: FormEvent<HTMLFormElement>, action: (data: Record<string, string>) => Promise<unknown>) {
    e.preventDefault()
    const form = e.currentTarget
    run(async () => {
      await action(Object.fromEntries(new FormData(form)) as Record<string, string>)
      form.reset()
    })
  }

  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()
  const hasCurrent = periods.some((p) => p.month === month && p.year === year)
  const open = detail?.period.status === 'open'

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4">
      <div className="mx-auto max-w-2xl space-y-4">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-600">G-Flow</h1>
          <button onClick={logout} className="text-red-600">Keluar</button>
        </header>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-2">
          <select value={periodId ?? ''} onChange={(e) => setPeriodId(Number(e.target.value))} className={input}>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.month}/{p.year}</option>
            ))}
          </select>
          {!hasCurrent && (
            <button
              className={button}
              onClick={() => run(async () => {
                const p = await api<Period>('/periods', { method: 'POST', body: JSON.stringify({ month, year }) })
                setPeriodId(p.id)
              })}
            >
              Buat bulan ini
            </button>
          )}
        </div>

        {detail && (
          <>
            <section className={`${card} grid grid-cols-3 gap-2 text-center`}>
              <div><p className="text-sm text-slate-500">Pemasukan</p><b>{rupiah(detail.total_income)}</b></div>
              <div><p className="text-sm text-slate-500">Dialokasikan</p><b>{rupiah(detail.total_allocated)}</b></div>
              <div><p className="text-sm text-slate-500">Belum dibagi</p><b>{rupiah(detail.unallocated)}</b></div>
            </section>

            {open && (
              <section className={`${card} space-y-3`}>
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => submit(e, (d) =>
                    api(`/periods/${periodId}/incomes`, {
                      method: 'POST',
                      body: JSON.stringify({ amount: Number(d.amount), note: d.note }),
                    }))}
                >
                  <input name="amount" type="number" min="1" placeholder="Jumlah pemasukan" required className={input} />
                  <input name="note" placeholder="Catatan" className={input} />
                  <button className={button}>Tambah pemasukan</button>
                </form>

                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => submit(e, (d) =>
                    api('/segments', { method: 'POST', body: JSON.stringify({ name: d.name }) }))}
                >
                  <input name="name" placeholder="Nama segmen (mis. Makan)" required maxLength={50} className={input} />
                  <button className={button}>Tambah segmen</button>
                </form>

                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => submit(e, (d) =>
                    api(`/periods/${periodId}/budgets`, {
                      method: 'PUT',
                      body: JSON.stringify({ segment_id: Number(d.segment_id), allocated: Number(d.allocated) }),
                    }))}
                >
                  <select name="segment_id" required className={input}>
                    <option value="">Pilih segmen</option>
                    {segments.filter((s) => s.is_active).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <input name="allocated" type="number" min="1" placeholder="Jatah" required className={input} />
                  <button className={button}>Atur jatah</button>
                </form>
              </section>
            )}

            {(detail.period.budgets ?? []).map((b) => {
              const spent = (b.expenses ?? []).reduce((sum, x) => sum + x.amount, 0)
              const percent = Math.round((spent / b.allocated) * 100)
              const color = percent >= 100 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
              return (
                <section key={b.id} className={card}>
                  <div className="flex justify-between">
                    <b>{segments.find((s) => s.id === b.segment_id)?.name}</b>
                    <span>{percent}%</span>
                  </div>
                  <div className="my-2 h-2 rounded-full bg-slate-200">
                    <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(percent, 100)}%` }} />
                  </div>
                  <p className="text-sm text-slate-500">
                    {rupiah(spent)} dari {rupiah(b.allocated)}, sisa {rupiah(b.allocated - spent)}
                  </p>
                </section>
              )
            })}
          </>
        )}
      </div>
    </main>
  )
}
