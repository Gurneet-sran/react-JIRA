import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import { DEFAULT_ORGS } from '../constants/orgs'
import { DUMMY_USERS, getDummyUserByEmail, type AppRole } from '../constants/dummyUsers'
import { getDummySession } from '../auth/dummySession'
import { DEFAULT_TEAM_REALM_ID } from '../db/kanbanDB'
import { debugLog, debugWarn } from '../utils/kanbanDebug'

export interface UserOrg {
  slug: string
  name: string
  realmId: string
}

const slugToRealmIdCache = new Map<string, string>()
const ACTIVE_ORG_REALM_KEY = 'kanban-active-org-realm'
const ORG_REALM_MAP_PREFIX = 'kanban-org-realm-map'

function orgRealmMapKey(email: string): string {
  return `${ORG_REALM_MAP_PREFIX}:${email.trim().toLowerCase()}`
}

export function getPersistedOrgRealmSlug(email: string, slug: string): string | null {
  try {
    const raw = localStorage.getItem(orgRealmMapKey(email))
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, string>
    return map[slug] ?? null
  } catch {
    return null
  }
}

export function persistOrgRealmSlug(email: string, slug: string, realmId: string): void {
  try {
    const key = orgRealmMapKey(email)
    const raw = localStorage.getItem(key)
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {}
    map[slug] = realmId
    localStorage.setItem(key, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

export function getStoredActiveOrgRealmId(): string | null {
  return sessionStorage.getItem(ACTIVE_ORG_REALM_KEY)
}

export function setActiveOrgRealmId(
  realmId: string,
  options?: { slug?: string; email?: string },
): void {
  sessionStorage.setItem(ACTIVE_ORG_REALM_KEY, realmId)
  if (options?.slug && options.email) {
    persistOrgRealmSlug(options.email, options.slug, realmId)
  }
}

export function clearActiveOrgRealmId(): void {
  sessionStorage.removeItem(ACTIVE_ORG_REALM_KEY)
}

function isInvalidCloudMemberId(id: string | undefined): boolean {
  return !!id?.startsWith('mbr-') || !!id?.startsWith('mmb-seed')
}

/** Cloud auth userId (usually email); local dummy id only when cloud is off. */
function resolveMemberUserId(email: string, fallbackUserId?: string): string | undefined {
  const normalizedEmail = email.trim().toLowerCase()

  if (isCloudConfigured()) {
    const cloudUser = db.cloud.currentUser.value
    if (
      cloudUser?.isLoggedIn &&
      cloudUser.userId &&
      cloudUser.email?.trim().toLowerCase() === normalizedEmail
    ) {
      return cloudUser.userId
    }
    return undefined
  }

  return fallbackUserId ?? getDummyUserByEmail(normalizedEmail)?.id
}

async function migrateRealmData(fromRealmId: string, toRealmId: string): Promise<void> {
  if (fromRealmId === toRealmId) return

  await db.transaction('rw', db.tasks, db.comments, db.members, async () => {
    await db.tasks.where('realmId').equals(fromRealmId).modify({ realmId: toRealmId })
    await db.comments.where('realmId').equals(fromRealmId).modify({ realmId: toRealmId })

    const duplicateMembers = await db.members
      .filter((member) => member.realmId === fromRealmId)
      .toArray()

    for (const member of duplicateMembers) {
      if (!member.email) {
        if (member.id) await db.members.delete(member.id)
        continue
      }

      if (isInvalidCloudMemberId(member.id)) {
        if (member.id) await db.members.delete(member.id)
        continue
      }

      const normalizedEmail = member.email.trim().toLowerCase()
      const existing = await db.members
        .filter(
          (entry) =>
            entry.realmId === toRealmId && entry.email === normalizedEmail,
        )
        .first()

      if (existing?.id) {
        if (member.id) await db.members.delete(member.id)
      } else if (member.id) {
        await db.members.update(member.id, { realmId: toRealmId })
      }
    }
  })
}

async function consolidateToStableRealm(orgName: string, stableRealmId: string): Promise<void> {
  const matches = await db.realms.filter((realm) => realm.name === orgName).toArray()
  const duplicateIds = matches
    .map((realm) => realm.realmId)
    .filter((id): id is string => !!id && id !== stableRealmId)

  for (const duplicateId of duplicateIds) {
    await migrateRealmData(duplicateId, stableRealmId)
    await db.realms.delete(duplicateId)
  }

  const legacyIds = new Set<string>([DEFAULT_TEAM_REALM_ID, ...duplicateIds])
  const allRealmIds = new Set(
    (await db.realms.toArray())
      .map((realm) => realm.realmId)
      .filter((id): id is string => !!id),
  )

  for (const realmId of allRealmIds) {
    if (realmId === stableRealmId) continue
    const realm = await db.realms.get(realmId)
    if (realm?.name !== orgName) continue
    await migrateRealmData(realmId, stableRealmId)
    await db.realms.delete(realmId)
  }

  for (const legacyId of legacyIds) {
    if (legacyId === stableRealmId) continue
    const taskCount = await db.tasks.where('realmId').equals(legacyId).count()
    if (taskCount > 0) {
      await migrateRealmData(legacyId, stableRealmId)
    }
  }
}

async function findOrCreateOwnedOrgRealm(org: (typeof DEFAULT_ORGS)[number]): Promise<string> {
  await consolidateToStableRealm(org.name, org.realmId)

  const cloudUser = db.cloud.currentUser.value
  const email = cloudUser?.email?.trim().toLowerCase()
  if (email) {
    persistOrgRealmSlug(email, org.slug, org.realmId)
  }

  const existing = await db.realms.get(org.realmId)
  if (!existing) {
    await db.realms.put({ realmId: org.realmId, name: org.name })
    debugLog('ensureStableOrgRealm:local-stub', { slug: org.slug, realmId: org.realmId })
  }

  return org.realmId
}

async function ensureStableOrgRealm(org: (typeof DEFAULT_ORGS)[number]): Promise<string> {
  if (isCloudConfigured()) {
    return findOrCreateOwnedOrgRealm(org)
  }

  await consolidateToStableRealm(org.name, org.realmId)

  const adminUser = DUMMY_USERS.find((user) => user.role === 'admin')
  const cloudUser = isCloudConfigured() ? db.cloud.currentUser.value : null
  const realmOwner =
    cloudUser?.isLoggedIn && cloudUser.userId ? cloudUser.userId : adminUser?.id

  const existing = await db.realms.get(org.realmId)
  const resolvedOwner =
    isCloudConfigured() && realmOwner ? realmOwner : (existing?.owner ?? realmOwner)

  if (!existing) {
    await db.realms.put({
      realmId: org.realmId,
      name: org.name,
      owner: resolvedOwner,
    })
  } else {
    await db.realms.put({
      ...existing,
      realmId: org.realmId,
      name: org.name,
      owner: resolvedOwner,
    })
  }

  return org.realmId
}

async function migrateLegacyTeamRealm(): Promise<void> {
  const alphaRealmId = DEFAULT_ORGS.find((org) => org.slug === 'org-alpha')?.realmId
  if (!alphaRealmId) return

  const legacy = await db.realms.get(DEFAULT_TEAM_REALM_ID)
  if (legacy) {
    await migrateRealmData(DEFAULT_TEAM_REALM_ID, alphaRealmId)
    await db.realms.delete(DEFAULT_TEAM_REALM_ID)
  }

  const teamBoard = await db.realms.filter((realm) => realm.name === 'Team Board').first()
  if (teamBoard?.realmId && teamBoard.realmId !== alphaRealmId) {
    await migrateRealmData(teamBoard.realmId, alphaRealmId)
    await db.realms.delete(teamBoard.realmId)
  }
}

async function ensureDefaultOrgsInternal(runMigration: boolean): Promise<Map<string, string>> {
  if (runMigration && !isCloudConfigured()) await migrateLegacyTeamRealm()

  const email = isCloudConfigured()
    ? db.cloud.currentUser.value?.email?.trim().toLowerCase()
    : undefined

  for (const org of DEFAULT_ORGS) {
    if (slugToRealmIdCache.has(org.slug)) continue
    const realmId = await ensureStableOrgRealm(org)
    slugToRealmIdCache.set(org.slug, realmId)
    if (email) persistOrgRealmSlug(email, org.slug, realmId)
  }

  return slugToRealmIdCache
}

export async function ensureDefaultOrgs(): Promise<Map<string, string>> {
  await db.open()
  return ensureDefaultOrgsInternal(true)
}

export async function deduplicateOrgMembers(realmId: string): Promise<void> {
  const members = await db.members.filter((member) => member.realmId === realmId).toArray()

  for (const member of members) {
    if (isInvalidCloudMemberId(member.id) && member.id) {
      await db.members.delete(member.id)
    }
  }

  for (const member of members) {
    if (!member.email?.trim() && member.id) {
      await db.members.delete(member.id)
    }
  }

  let remaining = await db.members.filter((member) => member.realmId === realmId).toArray()

  for (const member of remaining) {
    if (!member.id?.startsWith('mbr-')) continue
    const email = member.email?.trim().toLowerCase()
    if (!email) continue
    const hasCloudId = remaining.some(
      (entry) =>
        entry.id?.startsWith('mmb') &&
        entry.email?.trim().toLowerCase() === email,
    )
    if (hasCloudId) {
      await db.members.delete(member.id)
    }
  }

  remaining = await db.members.filter((member) => member.realmId === realmId).toArray()
  const byEmail = new Map<string, typeof remaining>()

  for (const member of remaining) {
    if (!member.email) continue
    const email = member.email.trim().toLowerCase()
    const group = byEmail.get(email) ?? []
    group.push(member)
    byEmail.set(email, group)
  }

  const memberScore = (member: (typeof remaining)[number]): number => {
    let score = 0
    if (member.id?.startsWith('mmb')) score += 100
    if (member.userId) score += 50
    if (member.name) score += 10
    if (member.invite === false) score += 5
    if (member.roles?.length) score += 5
    return score
  }

  for (const [, group] of byEmail) {
    if (group.length <= 1) continue

    const keeper = [...group].sort((a, b) => memberScore(b) - memberScore(a))[0]
    for (const member of group) {
      if (member.id && member.id !== keeper.id) {
        await db.members.delete(member.id)
      }
    }
  }
}

async function findMemberByRealmEmail(realmId: string, email: string) {
  const normalizedEmail = email.trim().toLowerCase()
  return db.members
    .where('[realmId+email]')
    .equals([realmId, normalizedEmail])
    .first()
    .catch(async () =>
      db.members
        .filter(
          (member) =>
            member.realmId === realmId &&
            member.email?.trim().toLowerCase() === normalizedEmail,
        )
        .first(),
    )
}

export async function ensureOrgMember(
  realmId: string,
  email: string,
  name: string,
  role: AppRole,
  userId?: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase()
  const resolvedUserId = resolveMemberUserId(normalizedEmail, userId)

  const memberPatch = {
    roles: [role],
    name,
    invite: false,
    ...(resolvedUserId ? { userId: resolvedUserId } : {}),
  }

  const existing = await findMemberByRealmEmail(realmId, normalizedEmail)
  const cloudUser = isCloudConfigured() ? db.cloud.currentUser.value : null
  const owner =
    !isCloudConfigured() && cloudUser?.isLoggedIn && cloudUser.userId
      ? cloudUser.userId
      : undefined

  if (existing?.id) {
    if (isInvalidCloudMemberId(existing.id)) {
      debugWarn('ensureOrgMember:deleting invalid member id', {
        realmId,
        email: normalizedEmail,
        id: existing.id,
      })
      await db.members.delete(existing.id)
    } else {
      await db.members.update(existing.id, {
        ...memberPatch,
        realmId,
        email: normalizedEmail,
        ...(owner ? { owner } : {}),
      })
      debugLog('ensureOrgMember:updated', { realmId, email: normalizedEmail, id: existing.id })
      await deduplicateOrgMembers(realmId)
      return
    }
  }

  try {
    const newId = await db.members.add({
      realmId,
      email: normalizedEmail,
      ...memberPatch,
      ...(owner ? { owner } : {}),
    })
    debugLog('ensureOrgMember:added', { realmId, email: normalizedEmail, id: String(newId) })
    await deduplicateOrgMembers(realmId)
  } catch (err) {
    debugWarn('ensureOrgMember:failed', {
      realmId,
      email: normalizedEmail,
      error: err instanceof Error ? err.message : String(err),
    })
    throw err
  }
}

export interface OrgMemberRow {
  id?: string
  realmId: string
  email: string
  name: string
  roles: AppRole[]
  userId?: string
}

export async function listOrgMembers(realmId: string): Promise<OrgMemberRow[]> {
  await db.open()
  const members = await db.members.where('realmId').equals(realmId).toArray()
  const unique = new Map<string, OrgMemberRow>()

  for (const member of members) {
    const email = member.email?.trim().toLowerCase()
    if (!email) continue
    if (!unique.has(email)) {
      unique.set(email, {
        id: member.id,
        realmId,
        email,
        name: member.name ?? email,
        roles: (member.roles ?? ['viewer']) as AppRole[],
        userId: member.userId,
      })
    }
  }

  if (unique.size > 0) {
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  const org = DEFAULT_ORGS.find((entry) => entry.realmId === realmId)
  if (!org) return []

  return DUMMY_USERS.filter((user) => user.orgSlugs.includes(org.slug))
    .map((user) => ({
      realmId,
      email: user.email,
      name: user.name,
      roles: [user.role],
      userId: user.id,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function syncCloudRealmOwners(): Promise<void> {
  if (!isCloudConfigured()) return

  const cloudUser = db.cloud.currentUser.value
  if (!cloudUser?.isLoggedIn || !cloudUser.userId) {
    debugWarn('syncCloudRealmOwners:skipped — cloud user not logged in')
    return
  }

  for (const org of DEFAULT_ORGS) {
    const existing = await db.realms.get(org.realmId)
    if (!existing) {
      await db.realms.put({
        realmId: org.realmId,
        name: org.name,
      })
      debugLog('syncCloudRealmOwners:local-stub', { realmId: org.realmId })
    }
  }
}

export async function clearUnauthorizedCloudMutations(clearTaskMutations = false): Promise<void> {
  if (!isCloudConfigured()) return

  await db.open()
  await db.table('$realms_mutations').clear()
  await db.table('$members_mutations').clear()

  if (clearTaskMutations) {
    await db.table('$tasks_mutations').clear()
    await db.table('$comments_mutations').clear()
  }
}

export async function sanitizeCloudSyncData(): Promise<void> {
  if (!isCloudConfigured()) return

  await db.open()
  await removeInvalidCloudSeedMembers()
}

export async function removeInvalidCloudSeedMembers(): Promise<void> {
  if (!isCloudConfigured()) return

  await db.open()
  const invalidMembers = await db.members
    .filter((member) => isInvalidCloudMemberId(member.id))
    .toArray()

  if (invalidMembers.length === 0) return

  debugLog('removeInvalidCloudSeedMembers', {
    count: invalidMembers.length,
    ids: invalidMembers.map((member) => member.id),
  })

  await db.transaction('rw', db.members, async () => {
    for (const member of invalidMembers) {
      if (member.id) {
        await db.members.delete(member.id)
      }
    }
  })
}

export async function provisionDemoOrgMemberships(): Promise<void> {
  await removeInvalidCloudSeedMembers()
  const map = await ensureDefaultOrgsInternal(false)

  debugLog('provisionDemoOrgMemberships:start', {
    realms: [...map.entries()].map(([slug, realmId]) => ({ slug, realmId })),
  })

  if (isCloudConfigured()) {
    const cloudUser = db.cloud.currentUser.value
    const dummyUser = cloudUser?.email ? getDummyUserByEmail(cloudUser.email) : undefined
    if (!dummyUser) return

    for (const org of DEFAULT_ORGS) {
      if (!dummyUser.orgSlugs.includes(org.slug)) continue
      const realmId = map.get(org.slug)
      if (!realmId) continue
      await ensureOrgMember(realmId, dummyUser.email, dummyUser.name, dummyUser.role, dummyUser.id)
      await deduplicateOrgMembers(realmId)
    }
    return
  }

  for (const org of DEFAULT_ORGS) {
    const realmId = map.get(org.slug)
    if (!realmId) continue

    for (const user of DUMMY_USERS) {
      if (!user.orgSlugs.includes(org.slug)) continue
      await ensureOrgMember(realmId, user.email, user.name, user.role, user.id)
    }

    await deduplicateOrgMembers(realmId)
    const memberCount = await db.members.filter((member) => member.realmId === realmId).count()
    debugLog('provisionDemoOrgMemberships:realm-done', { slug: org.slug, realmId, memberCount })
  }
}

export async function finalizeOrgAccessForCurrentUser(): Promise<void> {
  if (!isCloudConfigured()) return

  await db.open()
  await removeInvalidCloudSeedMembers()
  const user = db.cloud.currentUser.value
  if (!user?.isLoggedIn || !user.email || !user.userId) return

  const email = user.email.trim().toLowerCase()
  const userId = user.userId

  try {
    const invites =
      (db.cloud.invites as unknown as { value?: Array<{ accept?: () => Promise<void> }> })
        .value ?? []
    for (const invite of invites) {
      if (typeof invite.accept === 'function') {
        await invite.accept()
      }
    }
  } catch (err) {
    console.warn('[Org] Failed to accept invites:', err)
  }

  const memberships = await db.members
    .filter((member) => member.email?.trim().toLowerCase() === email)
    .toArray()
  for (const member of memberships) {
    if (!member.id || isInvalidCloudMemberId(member.id)) continue
    await db.members.update(member.id, {
      userId,
      invite: false,
    })
  }
}

export async function ensureCloudOrgAccess(): Promise<void> {
  if (!isCloudConfigured()) return

  await db.open()
  const cloudUser = db.cloud.currentUser.value
  if (!cloudUser?.isLoggedIn || !cloudUser.email) return

  await ensureDefaultOrgs()
  await syncCloudRealmOwners()
  await provisionDemoOrgMemberships()
  await finalizeOrgAccessForCurrentUser()
}

export async function getUserAccessibleOrgs(
  email: string | undefined,
  isGlobalAdmin: boolean,
): Promise<UserOrg[]> {
  const map = await ensureDefaultOrgs()
  const orgs: UserOrg[] = DEFAULT_ORGS.map((org) => ({
    slug: org.slug,
    name: org.name,
    realmId: map.get(org.slug) ?? org.realmId,
  }))

  if (isGlobalAdmin) return orgs
  if (!email) return []

  const normalizedEmail = email.trim().toLowerCase()
  const memberRealmIds = new Set(
    (await db.members
      .filter((member) => member.email?.trim().toLowerCase() === normalizedEmail)
      .toArray())
      .map((member) => member.realmId)
      .filter((id): id is string => !!id),
  )

  const dummyUser = getDummySession()?.email === normalizedEmail
    ? getDummySession()
    : getDummyUserByEmail(normalizedEmail)

  const accessible = new Map<string, UserOrg>()
  for (const org of orgs) {
    if (memberRealmIds.has(org.realmId)) {
      accessible.set(org.realmId, org)
    }
  }
  if (dummyUser) {
    for (const org of orgs) {
      if (dummyUser.orgSlugs.includes(org.slug)) {
        accessible.set(org.realmId, org)
      }
    }
  }

  return [...accessible.values()]
}

export async function createOrg(name: string): Promise<UserOrg> {
  await db.open()
  const trimmed = name.trim()
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  const existing = await db.realms.filter((realm) => realm.name === trimmed).first()
  if (existing?.realmId) {
    return { slug, name: existing.name ?? trimmed, realmId: existing.realmId }
  }

  const realmId = String(await db.realms.add({ name: trimmed }))
  return { slug, name: trimmed, realmId }
}

export async function getAllManagedOrgs(): Promise<UserOrg[]> {
  const map = await ensureDefaultOrgs()
  const defaultNames = new Set(DEFAULT_ORGS.map((org) => org.name))
  const result: UserOrg[] = DEFAULT_ORGS.map((org) => ({
    slug: org.slug,
    name: org.name,
    realmId: map.get(org.slug) ?? org.realmId,
  }))

  const realms = await db.realms.toArray()
  for (const realm of realms) {
    if (!realm.realmId || !realm.name || defaultNames.has(realm.name)) continue
    const slug = realm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    result.push({ slug, name: realm.name, realmId: realm.realmId })
  }

  return result
}

export function resetOrgCache(): void {
  slugToRealmIdCache.clear()
}

export async function ensureTeamRealm(): Promise<string> {
  const map = await ensureDefaultOrgs()
  return map.get('org-alpha') ?? DEFAULT_ORGS[0].realmId
}

export async function getTeamRealmId(): Promise<string> {
  const stored = getStoredActiveOrgRealmId()
  if (stored) return stored
  return ensureTeamRealm()
}

export function resetTeamRealmCache(): void {
  resetOrgCache()
}
