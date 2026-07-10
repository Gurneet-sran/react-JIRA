import { useEffect, useState } from 'react'
import { PRIORITY_LABELS } from '../../constants/columns'
import type { TaskFilters, TaskPriority } from '../../types/task'

interface FilterBarProps {
  filters: TaskFilters
  onSearchChange: (search: string) => void
  onPriorityChange: (priority: TaskPriority | 'all') => void
  onMineOnlyChange: (mineOnly: boolean) => void
  onClearFilters: () => void
}

export function FilterBar({
  filters,
  onSearchChange,
  onPriorityChange,
  onMineOnlyChange,
  onClearFilters,
}: FilterBarProps) {
  const [localSearch, setLocalSearch] = useState(filters.search)

  useEffect(() => {
    const timer = setTimeout(() => onSearchChange(localSearch), 200)
    return () => clearTimeout(timer)
  }, [localSearch, onSearchChange])

  useEffect(() => {
    setLocalSearch(filters.search)
  }, [filters.search])

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.priority !== 'all' ||
    filters.mineOnly

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => onMineOnlyChange(!filters.mineOnly)}
          aria-pressed={filters.mineOnly}
          className={`shrink-0 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:ring-2 focus:ring-blue-500 focus:outline-none ${
            filters.mineOnly
              ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          My tasks
        </button>
        <div className="relative flex-1">
          <svg
            className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="search"
            placeholder="Search tasks..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2 pr-3 pl-10 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={filters.priority}
          onChange={(e) => onPriorityChange(e.target.value as TaskPriority | 'all')}
          aria-label="Filter by priority"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
        >
          <option value="all">All priorities</option>
          {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {filters.mineOnly && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-800">
              My tasks only
              <button
                type="button"
                onClick={() => onMineOnlyChange(false)}
                aria-label="Clear my tasks filter"
                className="ml-1 hover:text-indigo-900"
              >
                ×
              </button>
            </span>
          )}
          {filters.search.trim() && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
              Search: &ldquo;{filters.search.trim()}&rdquo;
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('')
                  onSearchChange('')
                }}
                aria-label="Clear search"
                className="ml-1 hover:text-blue-900"
              >
                ×
              </button>
            </span>
          )}
          {filters.priority !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
              Priority: {PRIORITY_LABELS[filters.priority]}
              <button
                type="button"
                onClick={() => onPriorityChange('all')}
                aria-label="Clear priority filter"
                className="ml-1 hover:text-amber-900"
              >
                ×
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setLocalSearch('')
              onClearFilters()
            }}
            className="text-xs font-medium text-gray-600 underline hover:text-gray-900"
          >
            Clear all filters
          </button>
        </div>
      )}
    </div>
  )
}
