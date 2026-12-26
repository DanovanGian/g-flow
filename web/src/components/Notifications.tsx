import { useEffect, useState } from 'react'
import { api } from '../lib/api'

type Notification = { id: number; message: string; read_at: string | null }

export default function Notifications({ data }: { data: unknown }) {
  const [items, setItems] = useState<Notification[]>([])

  useEffect(() => {
    api<Notification[]>('/notifications')
      .then((list) => setItems(list.filter((n) => !n.read_at)))
      .catch(console.error)
  }, [data])

  async function read(id: number) {
    await api(`/notifications/${id}/read`, { method: 'PUT' })
    setItems((list) => list.filter((n) => n.id !== id))
  }

  return (
    <>
      {items.map((n) => (
        <div key={n.id} className="flex justify-between gap-2 rounded-lg bg-amber-100 p-3 text-sm">
          <span>{n.message}</span>
          <button onClick={() => read(n.id)} className="font-medium">Tutup</button>
        </div>
      ))}
    </>
  )
}
