export async function openExpenseProof(id: string | number) {
  const tab = window.open()
  if (!tab) throw new Error('Izinkan pop-up untuk membuka bukti pengeluaran.')

  const response = await fetch(`/api/expenses/${String(id).replace('expense-', '')}/proof`, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  })
  if (!response.ok) {
    tab.close()
    throw new Error('Bukti pengeluaran tidak bisa dibuka.')
  }

  tab.location.href = URL.createObjectURL(await response.blob())
}
