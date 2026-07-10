import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { ColumnConfig } from '../../constants/columns'
import type { Task } from '../../types/task'
import { EmptyState } from '../feedback/EmptyState'
import { TaskCard } from '../tasks/TaskCard'

interface ColumnProps {
  column: ColumnConfig
  tasks: Task[]
  commentCountByTaskId: Record<string, number>
  canAddTask?: boolean
  canEditTask?: boolean
  canDeleteTask?: boolean
  canDrag?: boolean
  onAddTask: (status: Task['status']) => void
  onEditTask: (task: Task) => void
  onDeleteTask: (task: Task) => void
}

export function Column({
  column,
  tasks,
  commentCountByTaskId,
  canAddTask = true,
  canEditTask = true,
  canDeleteTask = true,
  canDrag = true,
  onAddTask,
  onEditTask,
  onDeleteTask,
}: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id, disabled: !canDrag })

  return (
    <div
      className={`flex min-w-0 flex-col rounded-lg bg-gray-200 p-4 transition-colors ${isOver ? 'bg-gray-300/80 ring-2 ring-blue-400' : ''}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">{column.title}</h2>
        <span className="rounded-full bg-gray-300 px-2 py-0.5 text-xs font-medium text-gray-700">
          {tasks.length}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className="column-scroll flex max-h-[calc(100vh-12rem)] min-h-0 flex-1 flex-col gap-3 px-0.5"
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.length === 0 ? (
            <EmptyState variant="column" columnName={column.title} />
          ) : (
            tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                commentCount={commentCountByTaskId[task.id] ?? 0}
                canEdit={canEditTask}
                canDelete={canDeleteTask}
                canDrag={canDrag}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))
          )}
        </SortableContext>
      </div>

      {canAddTask && (
        <button
          type="button"
          onClick={() => onAddTask(column.id)}
          className="mt-4 w-full rounded-lg py-2 text-sm font-medium text-gray-600 transition-colors duration-200 hover:bg-gray-300/60 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          + Add task
        </button>
      )}
    </div>
  )
}
