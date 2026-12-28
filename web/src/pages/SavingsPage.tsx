import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { rupiah } from '../lib/types'
import SavingsHistory from '../components/SavingsHistory'

type Item = { id: number; name: string; price: number; priority: number; collected: number; shortage: number }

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
      <div>
        <h1 className="text-2xl font-bold">Tabungan</h1>
        <p className="text-sm text-slate-500">Lihat perkembangan saldo dan target wishlist.</p>
      </div>

      <section className="card space-y-4">
        <div className="rounded-xl bg-brand p-4 text-white">
          <p className="text-sm text-white/80">Total tabungan</p>
          <b className="text-2xl">{rupiah(balance)}</b>
        </div>
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <input name="name" placeholder="Barang impian" required maxLength={100} className="input min-w-48 flex-1 !py-2" />
          <input name="price" type="number" min="1" placeholder="Harga" required className="input w-40 !py-2" />
          <button className="btn-primary !py-2">Tambah wishlist</button>
        </form>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        {items.map((w) => (
          <div key={w.id} className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2">
              <input
                key={w.priority}
                type="number"
                min="1"
                defaultValue={w.priority}
                onBlur={(e) => changePriority(w, Number(e.target.value))}
                title="Prioritas"
                aria-label={`Prioritas ${w.name}`}
                className="input w-16 !px-2 !py-1 text-center"
              />
              <b className="flex-1">{w.name}</b>
              <span>{rupiah(w.price)}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200">
              <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.min((w.collected / w.price) * 100, 100)}%` }} />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">{w.shortage ? `Kurang ${rupiah(w.shortage)}` : 'Sudah cukup!'}</span>
              <div className="flex gap-3">
                {balance >= w.price && (
                  <button
                    onClick={() => confirm(`Beli ${w.name}?`) && run(() => api(`/wishlists/${w.id}/buy`, { method: 'POST' }))}
                    className="font-medium text-brand"
                  >
                    Beli
                  </button>
                )}
                <button onClick={() => run(() => api(`/wishlists/${w.id}`, { method: 'DELETE' }))} className="font-medium text-red-600">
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
