import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { DEFAULT_ORGS } from '../constants/orgs'
import {
  ensureDefaultOrgs,
  ensureCloudOrgAccess,
  getPersistedOrgRealmSlug,
  getStoredActiveOrgRealmId,
  getUserAccessibleOrgs,
  resetOrgCache,
  setActiveOrgRealmId,
  type UserOrg,
} from '../services/orgService'
import { getCloudBootstrapPromise, pushCloudData, waitForSyncSettled } from '../services/syncService'
import { isCloudConfigured } from '../config/cloud'
import { debugLog, debugSnapshot, loginDebugLog } from '../utils/kanbanDebug'

interface OrgContextValue {
  orgs: UserOrg[]
  activeOrg: UserOrg | null
  setActiveOrgRealmId: (realmId: string) => void
  canSwitchOrg: boolean
  isLoading: boolean
}

const OrgContext = createContext<OrgContextValue | null>(null)

function pickInitialOrgRealmId(
  accessible: UserOrg[],
  isGlobalAdmin: boolean,
  email: string | undefined,
): string | null {
  const stored = getStoredActiveOrgRealmId()
  const preferredSlug = isGlobalAdmin ? 'org-alpha' : accessible[0]?.slug

  if (email && preferredSlug) {
    const persisted = getPersistedOrgRealmSlug(email, preferredSlug)
    if (persisted && accessible.some((org) => org.realmId === persisted)) {
      return persisted
    }
  }

  const preferredRealmId = accessible.find((org) => org.slug === preferredSlug)?.realmId

  return (
    accessible.find((org) => org.realmId === stored)?.realmId ??
    preferredRealmId ??
    accessible.find((org) => org.slug === DEFAULT_ORGS[0]?.slug)?.realmId ??
    accessible[0]?.realmId ??
    null
  )
}

export function OrgProvider() {
  const { user, isAuthenticated } = useAuth()
  const [orgs, setOrgs] = useState<UserOrg[]>([])
  const [activeOrgRealmId, setActiveOrgRealmIdState] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const isGlobalAdmin = user?.roles.includes('admin') ?? false

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setOrgs([])
      setActiveOrgRealmIdState(null)
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)

    void (async () => {
      try {
        if (isCloudConfigured()) {
          loginDebugLog('OrgProvider:bootstrap:start', { email: user.email })
          resetOrgCache()
          await getCloudBootstrapPromise()
          loginDebugLog('OrgProvider:bootstrap:done')
          await ensureCloudOrgAccess()
          loginDebugLog('OrgProvider:ensureCloudOrgAccess:done')
          await pushCloudData()
          await waitForSyncSettled()
          loginDebugLog('OrgProvider:push:done')
        }
        await ensureDefaultOrgs()
        const accessible = await getUserAccessibleOrgs(user.email, isGlobalAdmin)
        if (cancelled) return

        const initial = pickInitialOrgRealmId(accessible, isGlobalAdmin, user.email)
        debugLog('OrgProvider:ready', {
          email: user.email,
          isGlobalAdmin,
          accessibleOrgs: accessible.map((org) => ({ slug: org.slug, realmId: org.realmId })),
          activeOrgRealmId: initial,
          persistedAlpha: user.email
            ? getPersistedOrgRealmSlug(user.email, 'org-alpha')
            : null,
        })
        setOrgs(accessible)
        setActiveOrgRealmIdState(initial)
        if (initial) {
          const activeSlug = accessible.find((org) => org.realmId === initial)?.slug
          setActiveOrgRealmId(initial, { slug: activeSlug, email: user.email })
        }
        await debugSnapshot('OrgProvider:ready', initial ?? undefined)
      } catch (err) {
        console.error('[Org] Failed to load organizations:', err)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user?.email, user?.id, isGlobalAdmin])

  const setActiveOrg = useCallback(
    (realmId: string) => {
      setActiveOrgRealmIdState(realmId)
      const slug = orgs.find((org) => org.realmId === realmId)?.slug
      setActiveOrgRealmId(realmId, {
        slug,
        email: user?.email,
      })
    },
    [orgs, user?.email],
  )

  const activeOrg = useMemo(
    () => orgs.find((org) => org.realmId === activeOrgRealmId) ?? null,
    [orgs, activeOrgRealmId],
  )

  const value = useMemo(
    (): OrgContextValue => ({
      orgs,
      activeOrg,
      setActiveOrgRealmId: setActiveOrg,
      canSwitchOrg: isGlobalAdmin && orgs.length > 1,
      isLoading,
    }),
    [orgs, activeOrg, setActiveOrg, isGlobalAdmin, isLoading],
  )

  return (
    <OrgContext.Provider value={value}>
      <Outlet />
    </OrgContext.Provider>
  )
}

export function useOrg(): OrgContextValue {
  const ctx = useContext(OrgContext)
  if (!ctx) throw new Error('useOrg must be used within OrgProvider')
  return ctx
}
