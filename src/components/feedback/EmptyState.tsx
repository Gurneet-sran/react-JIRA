interface EmptyStateProps {
  variant: 'board' | 'column'
  columnName?: string
  onAddTask?: () => void
}

export function EmptyState({ variant, columnName, onAddTask }: EmptyStateProps) {
  if (variant === 'board') {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-8 text-center">
        <p className="text-gray-600">No tasks yet. Create your first task to get started.</p>
        {onAddTask && (
          <button
            type="button"
            onClick={onAddTask}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            Add Task
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-lg border-2 border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
      {columnName ? `No tasks in ${columnName}` : 'Drop tasks here'}
    </div>
  )
}
