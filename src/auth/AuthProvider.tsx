import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLiveQuery, useObservable } from 'dexie-react-hooks'
import { avatarUrlForName } from '../constants/currentUser'
import { getDummyUserByEmail, type AppRole } from '../constants/dummyUsers'
import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import { clearDummySession, getDummySession, type DummySession } from './dummySession'
import { isLoggedOut, markLoggedOut, AUTH_SESSION_CHANGED } from './authSession'
import { runAuthOperation } from './authOperations'
import { clearActiveOrgRealmId } from '../services/orgService'
import { pushCloudData, resetCloudBootstrap } from '../services/syncService'

export interface AuthUser {
  id: string
  name: string
  email: string
  avatarUrl: string
  roles: AppRole[]
  isDummy: boolean
}

interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  logout: () => Promise<void>
  refreshDummySession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

const DB_READY_TIMEOUT_MS = 3000

function resolveAuthUserId(session: DummySession): string {
  return isCloudConfigured()
    ? session.email.trim().toLowerCase()
    : session.id
}

function mapDummySession(session: DummySession): AuthUser {
  return {
    id: resolveAuthUserId(session),
    name: session.name,
    email: session.email,
    avatarUrl: session.avatarUrl,
    roles: [session.role as AppRole],
    isDummy: true,
  }
}

function mapCloudUser(
  cloudUser: { userId?: string; name?: string; email?: string; isLoggedIn?: boolean },
  roles: AppRole[],
  isDummy: boolean,
): AuthUser | null {
  if (!cloudUser?.isLoggedIn) return null
  const name = cloudUser.name ?? cloudUser.email ?? 'User'
  const email = cloudUser.email ?? ''
  const id = email.trim().toLowerCase() || cloudUser.userId || ''
  return {
    id,
    name,
    email,
    avatarUrl: avatarUrlForName(name),
    roles,
    isDummy,
  }
}

function resolveRolesForEmail(
  email: string | undefined,
  memberRoles: string[] | undefined,
  dummySession: DummySession | null,
): AppRole[] {
  const dummyUser = getDummyUserByEmail(email)
  if (dummyUser?.role === 'admin') {
    return ['admin']
  }

  if (dummySession && dummySession.email === email && dummySession.role === 'admin') {
    return ['admin']
  }

  if (memberRoles && memberRoles.length > 0) {
    return memberRoles as AppRole[]
  }

  if (dummySession && dummySession.email === email) {
    return [dummySession.role as AppRole]
  }

  if (dummyUser) {
    return [dummyUser.role]
  }

  return ['viewer']
}

function useCloudUser() {
  return useObservable(
    () => db.cloud.currentUser,
    [],
    db.cloud.currentUser.value,
  )
}

function resolveCurrentUser(
  cloudConfigured: boolean,
  cloudUser: ReturnType<typeof useCloudUser>,
  cloudRoles: AppRole[],
  dummySession: DummySession | null,
): AuthUser | null {
  if (isLoggedOut()) return null

  const session = dummySession ?? getDummySession()

  if (cloudConfigured) {
    if (cloudUser?.isLoggedIn) {
      const isDummy =
        !!getDummyUserByEmail(cloudUser.email) ||
        session?.email === cloudUser.email
      return mapCloudUser(cloudUser, cloudRoles, isDummy)
    }
    if (session) {
      return mapDummySession(session)
    }
    return null
  }

  if (!session) return null
  return mapDummySession(session)
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const cloudConfigured = isCloudConfigured()
  const cloudUser = useCloudUser()
  const [dbReady, setDbReady] = useState(!cloudConfigured)
  const [sessionVersion, setSessionVersion] = useState(0)
  const [dummySession, setDummySessionState] = useState<DummySession | null>(() =>
    getDummySession(),
  )

  const memberRecord = useLiveQuery(
    async () => {
      if (!cloudConfigured || !cloudUser?.isLoggedIn || !cloudUser.email) {
        return undefined
      }
      return db.members.filter((member) => member.email === cloudUser.email).first()
    },
    [cloudConfigured, cloudUser?.email, cloudUser?.isLoggedIn],
    undefined,
  )

  const refreshDummySession = useCallback(() => {
    setDummySessionState(getDummySession())
    setSessionVersion((version) => version + 1)
  }, [])

  useEffect(() => {
    if (!cloudConfigured) return

    let cancelled = false
    const timeout = setTimeout(() => {
      if (!cancelled) setDbReady(true)
    }, DB_READY_TIMEOUT_MS)

    void db
      .open()
      .then(() => {
        if (!cancelled) setDbReady(true)
      })
      .catch((err: unknown) => {
        console.error('[KanbanDB] Failed to open database:', err)
        if (!cancelled) setDbReady(true)
      })

    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [cloudConfigured])

  useEffect(() => {
    const handler = () => setSessionVersion((version) => version + 1)
    window.addEventListener(AUTH_SESSION_CHANGED, handler)
    return () => window.removeEventListener(AUTH_SESSION_CHANGED, handler)
  }, [])

  useEffect(() => {
    const handler = () => refreshDummySession()
    window.addEventListener('dummy-session-changed', handler)
    return () => window.removeEventListener('dummy-session-changed', handler)
  }, [refreshDummySession])

  const cloudRoles = useMemo(
    () =>
      resolveRolesForEmail(
        cloudUser?.email,
        memberRecord?.roles,
        dummySession ?? getDummySession(),
      ),
    [cloudUser?.email, memberRecord?.roles, dummySession, sessionVersion],
  )

  const user = useMemo(
    (): AuthUser | null =>
      resolveCurrentUser(
        cloudConfigured,
        cloudUser,
        cloudRoles,
        dummySession ?? getDummySession(),
      ),
    [cloudConfigured, cloudUser, cloudRoles, dummySession, sessionVersion],
  )

  const isLoading = cloudConfigured && !dbReady

  const logout = useCallback(async () => {
    await runAuthOperation(async () => {
      markLoggedOut()
      clearDummySession()
      clearActiveOrgRealmId()
      setDummySessionState(null)
      setSessionVersion((version) => version + 1)
      resetCloudBootstrap()

      if (!isCloudConfigured()) return

      try {
        await Promise.race([
          pushCloudData(),
          new Promise<void>((resolve) => setTimeout(resolve, 3000)),
        ])
      } catch (err: unknown) {
        console.warn('[Auth] Push on logout failed:', err)
      }

      try {
        await Promise.race([
          db.cloud.logout(),
          new Promise<void>((resolve) => setTimeout(resolve, 5000)),
        ])
      } catch (err) {
        console.error('[Auth] Cloud logout failed:', err)
      }
    })
  }, [])

  const value = useMemo(
    (): AuthContextValue => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      logout,
      refreshDummySession,
    }),
    [user, isLoading, logout, refreshDummySession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuthContext must be used within AuthProvider')
  return ctx
}
