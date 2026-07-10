import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { DummyUserLogin } from '../components/auth/DummyUserLogin'
import { LoginForm } from '../components/auth/LoginForm'
import { ENABLE_DUMMY_USERS } from '../config/features'

export function LoginPage() {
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

  if (isAuthenticated) {
    return <Navigate to="/board" replace />
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">React Kanban</h1>
          <p className="mt-2 text-sm text-gray-600">Sign in to access your board</p>
        </div>

        <LoginForm />

        {ENABLE_DUMMY_USERS && (
          <div className="mt-8">
            <DummyUserLogin />
          </div>
        )}
      </div>
    </div>
  )
}
