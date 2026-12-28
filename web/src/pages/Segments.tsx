import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import type { Segment } from '../lib/types'

export default function Segments() {
  const [segments, setSegments] = useState<Segment[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => setSegments(await api<Segment[]>('/segments')), [])

  useEffect(() => {
    load().catch((err: Error) => setError(err.message))
  }, [load])

  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const name = new FormData(form).get('name')
    run(async () => {
      await api('/segments', { method: 'POST', body: JSON.stringify({ name }) })
      form.reset()
    })
  }

  const update = (s: Segment, changes: Partial<Segment>) =>
    run(() => api(`/segments/${s.id}`, { method: 'PUT', body: JSON.stringify({ ...s, ...changes }) }))

  function rename(s: Segment) {
    const name = prompt('Nama baru', s.name)?.trim()
    if (name) update(s, { name })
  }

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Segmen</h1>
        <p className="text-sm text-slate-500">Kelola kategori yang digunakan untuk membagi anggaran.</p>
      </div>
      <section className="card space-y-3">
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <input name="name" placeholder="Nama segmen (mis. Makan)" required maxLength={50} className="input !w-auto min-w-48 flex-1 !py-2" />
          <button className="btn-primary !py-2">Tambah segmen</button>
        </form>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {segments.map((s) => (
          <div key={s.id} className="flex items-center gap-2 border-t border-slate-100 pt-3">
            <span className={`mr-auto ${s.is_active ? 'font-medium' : 'text-slate-400 line-through'}`}>{s.name}</span>
            <button onClick={() => rename(s)} className="btn-secondary !px-3 !py-1.5 text-sm">Ubah</button>
            <button onClick={() => update(s, { is_active: !s.is_active })} className="btn-secondary !px-3 !py-1.5 text-sm">
              {s.is_active ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </div>
        ))}
        {!segments.length && !error && <p className="text-sm text-slate-500">Belum ada segmen. Tambahkan kategori pertama untuk mulai mengatur anggaran.</p>}
      </section>
    </>
  )
}
