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
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow">
      <form onSubmit={add} className="flex gap-2">
        <input name="name" placeholder="Nama segmen (mis. Makan)" required maxLength={50} className="flex-1 rounded-lg border border-slate-300 px-3 py-2" />
        <button className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Tambah</button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {segments.map((s) => (
        <div key={s.id} className="flex gap-3 border-t border-slate-100 pt-2">
          <span className={`flex-1 ${s.is_active ? '' : 'text-slate-400 line-through'}`}>{s.name}</span>
          <button onClick={() => rename(s)} className="text-emerald-600">Ubah</button>
          <button onClick={() => update(s, { is_active: !s.is_active })} className="text-slate-500">
            {s.is_active ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
        </div>
      ))}
    </section>
  )
}
