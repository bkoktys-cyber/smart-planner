import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../auth'

export default function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p className="py-16 text-muted">Загружаем…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}