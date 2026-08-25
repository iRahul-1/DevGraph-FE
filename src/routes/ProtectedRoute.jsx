import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/authContext.js'

/**
 * Gates the authenticated area. The originally requested location is carried in state so
 * the login screen can send the user back where they were headed.
 */
export function ProtectedRoute() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

/** Keeps an already-signed-in user out of /login and /register. */
export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
