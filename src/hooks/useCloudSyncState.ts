import { useObservable } from 'dexie-react-hooks'
import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import type { SyncState } from 'dexie-cloud-addon'

const OFFLINE_SYNC_STATE: SyncState = {
  status: 'offline',
  phase: 'offline',
}

export function useCloudSyncState() {
  const syncState = useObservable(
    () => db.cloud.syncState,
    [],
    db.cloud.syncState.value,
  )

  if (!isCloudConfigured()) {
    return {
      syncState: OFFLINE_SYNC_STATE,
      isActive: false,
      isReady: true,
      isOffline: false,
      hasError: false,
      label: null as string | null,
    }
  }

  const { status, phase } = syncState ?? OFFLINE_SYNC_STATE
  const isActive =
    phase === 'pulling' || phase === 'pushing' || status === 'connecting'
  const isReady = status === 'connected' && phase === 'in-sync'
  const isOffline = status === 'offline' || phase === 'offline'
  const hasError = status === 'error' || phase === 'error'

  let label: string | null = null
  if (hasError) {
    label = 'Sync error'
  } else if (isOffline) {
    label = 'Offline'
  } else if (status === 'connecting') {
    label = 'Connecting...'
  } else if (phase === 'pulling') {
    label = 'Downloading...'
  } else if (phase === 'pushing') {
    label = 'Uploading...'
  } else if (isReady) {
    label = 'Up to date'
  } else {
    label = 'Syncing...'
  }

  return { syncState, isActive, isReady, isOffline, hasError, label }
}
