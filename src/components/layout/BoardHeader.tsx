import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { useOrg } from '../../hooks/useOrg'
import { useBoardPermissions } from '../../hooks/usePermissions'
import type { KanbanBoardState } from '../../hooks/useKanbanBoard'
import { ErrorBanner } from '../feedback/ErrorBanner'
import { FilterBar } from '../filters/FilterBar'
import { SaveIndicator } from '../feedback/SaveIndicator'
import { SyncIndicator } from '../feedback/SyncIndicator'

interface BoardHeaderProps {
  board: KanbanBoardState
}

export function BoardHeader({ board }: BoardHeaderProps) {
  const { user, logout } = useAuth()
  const { activeOrg, orgs, canSwitchOrg, setActiveOrgRealmId } = useOrg()
  const navigate = useNavigate()
  const permissions = useBoardPermissions()
  const [menuOpen, setMenuOpen] = useState(false)

  const handleLogout = async () => {
    setMenuOpen(false)
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <header className="sticky top-0 z-10 mb-6 space-y-4 bg-gray-100/95 py-2 backdrop-blur">
      {permissions.isViewer && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-800">
          You have view-only access
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-gray-900">React Kanban</h1>
            {canSwitchOrg ? (
              <select
                value={activeOrg?.realmId ?? ''}
                onChange={(e) => setActiveOrgRealmId(e.target.value)}
                aria-label="Select organization"
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {orgs.map((org) => (
                  <option key={org.realmId} value={org.realmId}>
                    {org.name}
                  </option>
                ))}
              </select>
            ) : activeOrg ? (
              <span className="rounded-full bg-gray-200 px-3 py-1 text-sm font-medium text-gray-700">
                {activeOrg.name}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-gray-600">
            {board.totalTaskCount} task{board.totalTaskCount !== 1 ? 's' : ''} total
            {user && (
              <span className="text-gray-400"> · signed in as {user.name}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SyncIndicator />
          <SaveIndicator status={board.saveStatus} />
          {permissions.isAdmin && (
            <Link
              to="/admin"
              className="rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
            >
              Admin
            </Link>
          )}
          {permissions.canAddTask && (
            <button
              type="button"
              onClick={() => board.openCreateModal()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
            >
              Add Task
            </button>
          )}
          <div className="relative z-50">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
            >
              {user?.name ?? 'Account'}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                  role="presentation"
                />
                <div className="absolute right-0 z-50 mt-1 w-40 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
                  >
                    Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {board.errorMessage && (
        <ErrorBanner
          message={board.errorMessage}
          onRetry={board.boardStatus === 'error' ? board.retryLoad : undefined}
          onDismiss={board.dismissError}
        />
      )}

      <FilterBar
        filters={board.filters}
        onSearchChange={board.setSearch}
        onPriorityChange={board.setPriorityFilter}
        onMineOnlyChange={board.setMineOnly}
        onClearFilters={board.clearFilters}
      />
    </header>
  )
}
