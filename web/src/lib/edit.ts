import { api } from './api'

// Mengembalikan false jika user membatalkan.
export async function editEntry(path: string, item: { amount: number; note: string }) {
  const amount = prompt('Jumlah', String(item.amount))
  if (amount === null) return false
  const note = prompt('Catatan', item.note)
  if (note === null) return false
  await api(path, { method: 'PUT', body: JSON.stringify({ amount: Number(amount), note }) })
  return true
}

export async function removeEntry(path: string) {
  if (!confirm('Hapus data ini?')) return false
  await api(path, { method: 'DELETE' })
  return true
}
