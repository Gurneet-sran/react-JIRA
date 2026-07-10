import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import { debugLog, debugSnapshot, debugWarn, loginDebugLog, loginDebugWarn } from '../utils/kanbanDebug'
import {
  ensureCloudOrgAccess,
  removeInvalidCloudSeedMembers,
  resetOrgCache,
} from './orgService'

const SYNC_SETTLE_MS = 5000
const CLOUD_SYNC_TIMEOUT_MS = 30000

function isCloudUserLoggedIn(): boolean {
  return !!db.cloud.currentUser.value?.isLoggedIn
}

function currentSyncSnapshot() {
  const { phase, status, license } = db.cloud.syncState.value
  return { phase, status, license }
}

async function runCloudSync(label: string): Promise<void> {
  if (!isCloudUserLoggedIn()) {
    loginDebugWarn(`${label}:skipped-not-logged-in`)
    return
  }

  loginDebugLog(`${label}:sync:start`, { syncState: currentSyncSnapshot() })
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      db.cloud.sync(),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error(`Cloud sync timed out after ${CLOUD_SYNC_TIMEOUT_MS}ms`)),
          CLOUD_SYNC_TIMEOUT_MS,
        )
      }),
    ])
    loginDebugLog(`${label}:sync:done`, { syncState: currentSyncSnapshot() })
  } catch (err) {
    loginDebugWarn(`${label}:sync:failed`, {
      error: err instanceof Error ? err.message : String(err),
      syncState: currentSyncSnapshot(),
    })
    throw err
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

export async function waitForSyncSettled(timeoutMs = SYNC_SETTLE_MS): Promise<void> {
  if (!isCloudConfigured()) return

  loginDebugLog('waitForSyncSettled:start', { timeoutMs, syncState: currentSyncSnapshot() })
  const start = Date.now()
  let stableSince: number | null = null
  let lastLoggedSecond = -1

  while (Date.now() - start < timeoutMs) {
    const { phase, status } = db.cloud.syncState.value
    const elapsedSec = Math.floor((Date.now() - start) / 1000)
    if (elapsedSec !== lastLoggedSecond) {
      lastLoggedSecond = elapsedSec
      loginDebugLog('waitForSyncSettled:tick', { phase, status, elapsedSec })
    }

    if (phase === 'error' || status === 'error') {
      loginDebugWarn('waitForSyncSettled:exit-error-state', { phase, status })
      return
    }
    if (status === 'offline' || phase === 'offline') {
      loginDebugWarn('waitForSyncSettled:exit-offline', { phase, status })
      return
    }

    const isActive =
      phase === 'pulling' || phase === 'pushing' || status === 'connecting'

    if (isActive) {
      stableSince = null
    } else if (phase === 'in-sync' && status === 'connected') {
      if (stableSince === null) {
        stableSince = Date.now()
      } else if (Date.now() - stableSince >= 300) {
        loginDebugLog('waitForSyncSettled:settled', { elapsedMs: Date.now() - start })
        return
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  loginDebugWarn('waitForSyncSettled:timeout', {
    timeoutMs,
    syncState: currentSyncSnapshot(),
  })
}

export async function pullCloudData(): Promise<void> {
  if (!isCloudConfigured() || !isCloudUserLoggedIn()) {
    loginDebugWarn('pullCloudData:skipped')
    return
  }

  loginDebugLog('pullCloudData:start')
  await db.open()
  try {
    await runCloudSync('pullCloudData')
  } catch (err) {
    debugWarn('pullCloudData:sync failed, retrying', {
      error: err instanceof Error ? err.message : String(err),
    })
    loginDebugLog('pullCloudData:retry:start')
    await removeInvalidCloudSeedMembers()
    try {
      await runCloudSync('pullCloudData:retry')
    } catch (retryErr) {
      loginDebugWarn('pullCloudData:retry-failed', {
        error: retryErr instanceof Error ? retryErr.message : String(retryErr),
      })
      console.warn('[Cloud sync] Pull/push failed:', retryErr)
    }
  }
  await removeInvalidCloudSeedMembers()
  await waitForSyncSettled()
  loginDebugLog('pullCloudData:done', { syncState: currentSyncSnapshot() })
}

export async function pushCloudData(): Promise<void> {
  if (!isCloudConfigured() || !isCloudUserLoggedIn()) return

  await db.open()
  try {
    await runCloudSync('pushCloudData')
    await waitForSyncSettled(4000)
  } catch (err) {
    loginDebugWarn('pushCloudData:failed', {
      error: err instanceof Error ? err.message : String(err),
    })
    console.warn('[Cloud sync] Push on logout failed:', err)
  }
}

export async function syncToCloud(): Promise<void> {
  if (!isCloudConfigured() || !isCloudUserLoggedIn()) return

  await db.open()
  try {
    const beforeCount = await db.tasks.count()
    await runCloudSync('syncToCloud')
    await waitForSyncSettled(6000)
    const afterCount = await db.tasks.count()
    debugLog('syncToCloud:done', { beforeCount, afterCount })
  } catch (err) {
    debugWarn('syncToCloud:failed', {
      error: err instanceof Error ? err.message : String(err),
    })
    console.warn('[Cloud sync] Background sync failed:', err)
    throw err
  }
}

export async function bootstrapCloudSession(): Promise<void> {
  if (!isCloudConfigured()) return

  loginDebugLog('bootstrapCloudSession:start')
  debugLog('bootstrapCloudSession:start')
  await db.open()
  resetOrgCache()

  await pullCloudData()
  await debugSnapshot('bootstrap:after-pull')

  loginDebugLog('bootstrapCloudSession:ensureCloudOrgAccess:start')
  await removeInvalidCloudSeedMembers()
  await ensureCloudOrgAccess()
  loginDebugLog('bootstrapCloudSession:ensureCloudOrgAccess:done')

  loginDebugLog('bootstrapCloudSession:push:start')
  await pushCloudData()
  await waitForSyncSettled()
  loginDebugLog('bootstrapCloudSession:complete', { syncState: currentSyncSnapshot() })
  await debugSnapshot('bootstrap:complete')
}

let cloudBootstrapPromise: Promise<void> | null = null
let cloudBootstrapDone = false

export function resetCloudBootstrap(): void {
  cloudBootstrapDone = false
  cloudBootstrapPromise = null
}

export function getCloudBootstrapPromise(): Promise<void> {
  if (!isCloudConfigured()) return Promise.resolve()
  if (cloudBootstrapDone) {
    loginDebugLog('bootstrap:getCloudBootstrapPromise:already-done')
    return Promise.resolve()
  }

  if (!cloudBootstrapPromise) {
    loginDebugLog('bootstrap:getCloudBootstrapPromise:create')
    cloudBootstrapPromise = bootstrapCloudSession()
      .then(() => {
        cloudBootstrapDone = true
        loginDebugLog('bootstrap:getCloudBootstrapPromise:resolved')
      })
      .catch((err) => {
        cloudBootstrapPromise = null
        loginDebugWarn('bootstrap:getCloudBootstrapPromise:rejected', {
          error: err instanceof Error ? err.message : String(err),
        })
        debugWarn('bootstrapCloudSession:failed', {
          error: err instanceof Error ? err.message : String(err),
        })
        throw err
      })
  } else {
    loginDebugLog('bootstrap:getCloudBootstrapPromise:reuse-existing')
  }

  return cloudBootstrapPromise
}

export function syncCloudInBackground(): void {
  void getCloudBootstrapPromise().catch(() => undefined)
}

export function isCloudSyncActive(): boolean {
  if (!isCloudConfigured()) return false
  const { phase, status } = db.cloud.syncState.value
  return phase === 'pulling' || phase === 'pushing' || status === 'connecting'
}

export function isCloudSyncReady(): boolean {
  if (!isCloudConfigured()) return true
  const { phase, status } = db.cloud.syncState.value
  return status === 'connected' && phase === 'in-sync'
}
