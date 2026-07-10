import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import type { DummyUser } from '../constants/dummyUsers'
import { ensureDefaultOrgs, provisionDemoOrgMemberships, resetOrgCache } from '../services/orgService'
import { getCloudBootstrapPromise, resetCloudBootstrap } from '../services/syncService'
import { setDummySession } from './dummySession'
import { clearLoggedOut } from './authSession'
import { runAuthOperation } from './authOperations'
import { loginDebugLog, loginDebugWarn } from '../utils/kanbanDebug'

function finishDummyLogin(user: DummyUser): void {
  setDummySession({
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    orgSlugs: user.orgSlugs,
  })
  clearLoggedOut()
  resetOrgCache()
  resetCloudBootstrap()
}

async function ensureCloudDemoLogin(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase()
  loginDebugLog('loginAsDummyUser:cloud-login:start', { email: normalized })
  await db.open()

  const current = db.cloud.currentUser.value
  if (
    !current?.isLoggedIn ||
    current.email?.trim().toLowerCase() !== normalized
  ) {
    await db.cloud.login({ grant_type: 'demo', email: normalized })
  }

  resetCloudBootstrap()
  await getCloudBootstrapPromise()
  loginDebugLog('loginAsDummyUser:cloud-login:done', { email: normalized })
}

export async function loginAsDummyUser(user: DummyUser): Promise<void> {
  loginDebugLog('loginAsDummyUser:start', {
    email: user.email,
    cloudConfigured: isCloudConfigured(),
  })

  await runAuthOperation(async () => {
    finishDummyLogin(user)

    await db.open()

    if (isCloudConfigured()) {
      try {
        await ensureCloudDemoLogin(user.email)
      } catch (err) {
        loginDebugWarn('loginAsDummyUser:cloud-login:failed', {
          email: user.email,
          error: err instanceof Error ? err.message : String(err),
        })
        throw err
      }
    }

    await ensureDefaultOrgs()
    await provisionDemoOrgMemberships()

    loginDebugLog('loginAsDummyUser:complete', { email: user.email })
  })
}
