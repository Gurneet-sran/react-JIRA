import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loginAsDummyUser } from '../../auth/loginAsDummyUser'
import { DUMMY_USERS } from '../../constants/dummyUsers'
import { endLoginTrace, loginDebugLog, loginDebugWarn, startLoginTrace } from '../../utils/kanbanDebug'

export function DummyUserLogin() {
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState(DUMMY_USERS[0]?.id ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedUser = DUMMY_USERS.find((u) => u.id === selectedId)

  const handleSignIn = async () => {
    if (!selectedUser) return
    setLoading(true)
    setError(null)
    startLoginTrace(selectedUser.email)
    loginDebugLog('ui:sign-in-clicked', {
      userId: selectedUser.id,
      email: selectedUser.email,
    })

    try {
      loginDebugLog('ui:loginAsDummyUser:start')
      await loginAsDummyUser(selectedUser)
      loginDebugLog('ui:loginAsDummyUser:done')
      loginDebugLog('ui:navigate', { to: '/board' })
      navigate('/board', { replace: true })
      endLoginTrace('success')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to sign in.'
      loginDebugWarn('ui:sign-in-failed', {
        message,
        stack: err instanceof Error ? err.stack : undefined,
      })
      endLoginTrace('error', { message })
      setError(message)
    } finally {
      loginDebugLog('ui:sign-in-finished')
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="bg-white px-3 text-gray-500">Quick sign-in (demo)</span>
        </div>
      </div>

      <div>
        <label htmlFor="dummy-user" className="mb-1 block text-sm font-medium text-gray-700">
          Select user
        </label>
        <select
          id="dummy-user"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
        >
          {DUMMY_USERS.map((user) => (
            <option key={user.id} value={user.id}>
              {user.displayLabel}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="button"
        onClick={() => void handleSignIn()}
        disabled={loading || !selectedUser}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading && (
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
        )}
        Sign in as selected user
      </button>
    </div>
  )
}
