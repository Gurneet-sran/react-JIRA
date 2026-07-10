import { useCloudSyncState } from '../../hooks/useCloudSyncState'
import { isCloudConfigured } from '../../config/cloud'

export function SyncIndicator() {
  const { isActive, isReady, isOffline, hasError, label } = useCloudSyncState()

  if (!isCloudConfigured() || !label) return null

  if (hasError) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-red-600" aria-live="polite">
        <span className="h-2 w-2 rounded-full bg-red-500" />
        {label}
      </div>
    )
  }

  if (isOffline) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-amber-600" aria-live="polite">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        {label}
      </div>
    )
  }

  if (isActive || !isReady) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-gray-600" aria-live="polite">
        <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
        {label}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1.5 text-xs text-emerald-600" aria-live="polite">
      <span className="h-2 w-2 rounded-full bg-emerald-500" />
      {label}
    </div>
  )
}
