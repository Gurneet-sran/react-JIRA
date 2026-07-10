import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../../db/kanbanDB'
import { isCloudConfigured } from '../../config/cloud'
import { resetOrgCache } from '../../services/orgService'
import { resetCloudBootstrap } from '../../services/syncService'
import { clearLoggedOut } from '../../auth/authSession'
import { runAuthOperation } from '../../auth/authOperations'

type LoginStep = 'email' | 'otp'

export function LoginForm() {
  const navigate = useNavigate()
  const [step, setStep] = useState<LoginStep>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cloudReady = isCloudConfigured()

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cloudReady) {
      setError('Cloud login requires VITE_DEXIE_CLOUD_URL to be configured.')
      return
    }

    const trimmed = email.trim()
    if (!trimmed) {
      setError('Please enter your email address.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      await db.cloud.login({ email: trimmed, grant_type: 'otp' })
      setStep('otp')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim()
    const trimmedOtp = otp.trim()
    if (!trimmedOtp) {
      setError('Please enter the verification code.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      await runAuthOperation(async () => {
        await db.open()
        await db.cloud.login({
          email: trimmedEmail,
          otp: trimmedOtp,
          grant_type: 'otp',
        })
        clearLoggedOut()
        resetOrgCache()
        resetCloudBootstrap()
      })
      navigate('/board', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.')
    } finally {
      setLoading(false)
    }
  }

  if (!cloudReady) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        Email login requires a Dexie Cloud database URL. Set{' '}
        <code className="rounded bg-amber-100 px-1">VITE_DEXIE_CLOUD_URL</code> in your{' '}
        <code className="rounded bg-amber-100 px-1">.env</code> file, or use quick sign-in
        below if enabled for development.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {step === 'email' ? (
        <form onSubmit={handleSendCode} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-sm font-medium text-gray-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError(null)
              }}
              placeholder="you@example.com"
              autoComplete="email"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && (
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            Send code
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <p className="text-sm text-gray-600">
            We sent a verification code to <strong>{email}</strong>
          </p>
          <div>
            <label htmlFor="login-otp" className="mb-1 block text-sm font-medium text-gray-700">
              Verification code
            </label>
            <input
              id="login-otp"
              type="text"
              inputMode="numeric"
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value)
                if (error) setError(null)
              }}
              placeholder="Enter code from email"
              autoComplete="one-time-code"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setStep('email')
                setOtp('')
                setError(null)
              }}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              )}
              Verify
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
