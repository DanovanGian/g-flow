import { api } from './api'
import type { Period, PeriodDetail, Segment } from './types'

export type OpenBudgetOption = { id: number; label: string }

export async function getOpenBudgetOptions(): Promise<OpenBudgetOption[]> {
  const [periods, segments] = await Promise.all([
    api<Period[]>('/periods'),
    api<Segment[]>('/segments'),
  ])
  const openPeriods = periods.filter((period) => period.status === 'open')
  const details = await Promise.all(openPeriods.map((period) =>
    api<PeriodDetail>(`/periods/${period.id}`)))

  return details.flatMap((detail) => {
    const month = new Date(detail.period.year, detail.period.month - 1)
      .toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
    return (detail.period.budgets ?? []).map((budget) => ({
      id: budget.id,
      label: `${month} · ${segments.find((segment) => segment.id === budget.segment_id)?.name ?? 'Segmen'}`,
    }))
  })
}
