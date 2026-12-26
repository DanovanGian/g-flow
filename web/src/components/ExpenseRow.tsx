import { editEntry, removeEntry } from '../lib/edit'
import { rupiah } from '../lib/types'

type Expense = { id: number; amount: number; note: string; proof_url: string | null; no_proof_reason: string | null }
type Props = { expense: Expense; open: boolean; onProof: (id: number) => void; onChanged: () => Promise<void> }

export default function ExpenseRow({ expense: x, open, onProof, onChanged }: Props) {
  async function run(action: () => Promise<boolean>) {
    try {
      if (await action()) await onChanged()
    } catch (err) {
      alert((err as Error).message)
    }
  }

  return (
    <div className="space-y-1 border-t border-slate-100 pt-2 text-sm">
      <p>{x.note || 'Tanpa catatan'}: {rupiah(x.amount)}</p>
      <div className="flex gap-3">
        {x.proof_url
          ? <button onClick={() => onProof(x.id)} className="text-emerald-600">Lihat bukti</button>
          : <span className="text-slate-400">{x.no_proof_reason}</span>}
        {open && (
          <>
            <button onClick={() => run(() => editEntry(`/expenses/${x.id}`, x))} className="ml-auto text-emerald-600">Ubah</button>
            <button onClick={() => run(() => removeEntry(`/expenses/${x.id}`))} className="text-red-600">Hapus</button>
          </>
        )}
      </div>
    </div>
  )
}
