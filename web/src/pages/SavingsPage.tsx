import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { rupiah } from '../lib/types'
import SavingsHistory from "../components/SavingsHistory"

type Item = { id: number; name: string; price: number; priority: number; collected: number; shortage: number }

const input = 'rounded-lg border border-slate-300 px-3 py-2'

export default function SavingsPage() {
  const [balance, setBalance] = useState(0)
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const res = await api<{ balance: number; items: Item[] }>('/wishlists')
    setBalance(res.balance)
    setItems(res.items)
  }, [])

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
    const d = new FormData(form)
    run(async () => {
      await api('/wishlists', {
        method: 'POST',
        body: JSON.stringify({ name: d.get('name'), price: Number(d.get('price')), priority: items.length + 1 }),
      })
      form.reset()
    })
  }

  function changePriority(w: Item, priority: number) {
    if (priority < 1 || priority === w.priority) return
    run(() => api(`/wishlists/${w.id}`, {
      method: 'PUT',
      body: JSON.stringify({ name: w.name, price: w.price, priority }),
    }))
  }

  return (
    <>
      <section className="rounded-2xl bg-emerald-600 p-4 text-white shadow">
        <p className="text-sm">Total tabungan</p>
        <b className="text-2xl">{rupiah(balance)}</b>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow">
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <input name="name" placeholder="Barang impian" required maxLength={100} className={input} />
          <input name="price" type="number" min="1" placeholder="Harga" required className={input} />
          <button className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Tambah wishlist</button>
        </form>
        {error && <p className="text-sm text-red-600">{error}</p>}

        {items.map((w) => (
          <div key={w.id} className="space-y-1 border-t border-slate-100 pt-2">
            <div className="flex items-center gap-2">
              <input
                key={w.priority}
                type="number"
                min="1"
                defaultValue={w.priority}
                onBlur={(e) => changePriority(w, Number(e.target.value))}
                title="Prioritas"
                className="w-14 rounded border border-slate-300 px-2"
              />
              <b className="flex-1">{w.name}</b>
              <span>{rupiah(w.price)}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200">
              <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${(w.collected / w.price) * 100}%` }} />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">{w.shortage ? `Kurang ${rupiah(w.shortage)}` : 'Sudah cukup!'}</span>
              <div className="flex gap-3">
                {balance >= w.price && (
                  <button
                    onClick={() => confirm(`Beli ${w.name}?`) && run(() => api(`/wishlists/${w.id}/buy`, { method: 'POST' }))}
                    className="text-emerald-600"
                  >
                    Beli
                  </button>
                )}
                <button onClick={() => run(() => api(`/wishlists/${w.id}`, { method: 'DELETE' }))} className="text-red-600">
                  Hapus
                </button>
              </div>
            </div>
          </div>
        ))}
      </section>
      <SavingsHistory data={items} />
    </>
  )
}
