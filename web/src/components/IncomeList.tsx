import { editEntry, removeEntry } from '../lib/edit'
import { rupiah } from '../lib/types'

type Income = { id: number; amount: number; note: string }
type Props = { incomes: Income[]; open: boolean; onChanged: () => Promise<void> }

export default function IncomeList({ incomes, open, onChanged }: Props) {
  async function run(action: () => Promise<boolean>) {
    try {
      if (await action()) await onChanged()
    } catch (err) {
      alert((err as Error).message)
    }
  }

  if (!incomes.length) return null

  return (
    <details className="rounded-2xl bg-white p-4 shadow">
      <summary className="font-semibold">Daftar pemasukan ({incomes.length})</summary>
      {incomes.map((i) => (
        <div key={i.id} className="mt-2 flex gap-3 border-t border-slate-100 pt-2 text-sm">
          <span className="flex-1">{i.note || 'Tanpa catatan'}: {rupiah(i.amount)}</span>
          {open && (
            <>
              <button onClick={() => run(() => editEntry(`/incomes/${i.id}`, i))} className="text-emerald-600">Ubah</button>
              <button onClick={() => run(() => removeEntry(`/incomes/${i.id}`))} className="text-red-600">Hapus</button>
            </>
          )}
        </div>
      ))}
    </details>
  )
}
