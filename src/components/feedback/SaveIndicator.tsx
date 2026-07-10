import type { SaveStatus } from '../../types/task'

interface SaveIndicatorProps {
  status: SaveStatus
}

export function SaveIndicator({ status }: SaveIndicatorProps) {
  if (status === 'idle') return null

  return (
    <div
      aria-live="polite"
      className="flex items-center gap-2 text-sm"
    >
      {status === 'saving' && (
        <>
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
          <span className="text-gray-600">Saving...</span>
        </>
      )}
      {status === 'saved' && (
        <>
          <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <span className="text-emerald-600">All changes saved</span>
        </>
      )}
      {status === 'error' && (
        <span className="text-red-600">Save failed</span>
      )}
    </div>
  )
}
