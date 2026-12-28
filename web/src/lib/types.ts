export type Period = { id: number; month: number; year: number; status: 'open' | 'closed' }
export type Segment = { id: number; name: string; is_active: boolean }
export type Budget = { id: number; segment_id: number; allocated: number; expenses?: { amount: number }[] }
export type PeriodDetail = {
  period: Period & { budgets?: Budget[]; incomes?: { id: number; amount: number; note: string }[] }
  total_income: number
  total_allocated: number
  unallocated: number
}

export const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

export type Transaction = {
  id: string
  type: 'income' | 'expense'
  category: string
  has_proof: boolean
  note: string
  amount: number
  date: string
}
