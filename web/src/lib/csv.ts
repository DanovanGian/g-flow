import type { Transaction } from './types'

export function downloadTransactionsCsv(items: Transaction[]) {
  const cell = (value: string | number) => {
    const text = String(value)
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
  }
  const rows = [
    ['Tanggal', 'Jenis', 'Kategori', 'Catatan', 'Jumlah'],
    ...items.map((item) => [item.date, item.type, item.category, item.note, item.amount]),
  ]
  const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(cell).join(',')).join('\n')], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'g-flow-report.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
