import { useState } from 'react'

export default function MoneyInput({ name, defaultValue }: { name: string; defaultValue?: number }) {
  const [raw, setRaw] = useState(defaultValue ? String(defaultValue) : '')

  return (
    <div className="relative">
      <span className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400">Rp</span>
      <input
        inputMode="numeric"
        required
        autoFocus
        placeholder="0"
        value={raw ? Number(raw).toLocaleString('id-ID') : ''}
        onChange={(e) => setRaw(e.target.value.replace(/\D/g, '').slice(0, 13))}
        className="input !pl-12 text-2xl font-bold"
      />
      <input type="hidden" name={name} value={raw} />
    </div>
  )
}
