import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api'

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const isRegister = mode === 'register'

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))

    try {
      if (isRegister) await api('/register', { method: 'POST', body })
      const { token } = await api<{ token: string }>('/login', { method: 'POST', body })
      localStorage.setItem('token', token)
      navigate('/')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2'

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-emerald-600">G-Flow</h1>
        {isRegister && <input name="name" placeholder="Nama" required className={input} />}
        <input name="email" type="email" placeholder="Email" required className={input} />
        <input name="password" type="password" placeholder="Password" required minLength={isRegister ? 8 : undefined} className={input} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={loading} className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white disabled:opacity-50">
          {isRegister ? 'Daftar' : 'Masuk'}
        </button>
        <p className="text-center text-sm">
          <Link to={isRegister ? '/login' : '/register'} className="text-emerald-600">
            {isRegister ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
          </Link>
        </p>
      </form>
    </main>
  )
}
