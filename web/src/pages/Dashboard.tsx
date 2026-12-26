import { useNavigate } from 'react-router'

export default function Dashboard() {
  const navigate = useNavigate()

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <button onClick={logout} className="mt-4 text-red-600">Keluar</button>
    </main>
  )
}
