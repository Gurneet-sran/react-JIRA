import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'

export function AuthGuard() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading && isAuthenticated) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-gray-100">
        <div className="flex items-center gap-3 text-gray-600">
          <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
          Loading...
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
