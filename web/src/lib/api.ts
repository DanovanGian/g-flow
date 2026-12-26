export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token')
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json')

  const res = await fetch(`/api${path}`, { ...options, headers })

  if (res.status === 401 && token) {
    localStorage.removeItem('token')
    window.location.href = '/login'
  }
  if (res.status === 204) return undefined as T

  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'Terjadi kesalahan')
  return data as T
}
