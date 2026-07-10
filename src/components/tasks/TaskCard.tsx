import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Task } from '../../types/task'
import { getPriorityBorderClass } from './priorityStyles'
import { PriorityBadge } from './PriorityBadge'
import { TaskCardActions } from './TaskCardActions'

interface TaskCardProps {
  task: Task
  commentCount?: number
  canEdit?: boolean
  canDelete?: boolean
  canDrag?: boolean
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

export function TaskCard({
  task,
  commentCount = 0,
  canEdit = true,
  canDelete = true,
  canDrag = true,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: !canDrag })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const borderClass = getPriorityBorderClass(task.priority)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group min-w-0 overflow-hidden rounded-lg border-l-4 bg-white p-4 shadow-sm transition-shadow duration-200 hover:shadow-md ${borderClass} ${isDragging ? 'opacity-50' : ''} ${canEdit ? 'cursor-pointer' : ''}`}
      onClick={() => canEdit && onEdit(task)}
      role={canEdit ? 'button' : undefined}
      tabIndex={canEdit ? 0 : undefined}
      onKeyDown={
        canEdit
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onEdit(task)
              }
            }
          : undefined
      }
    >
      <div className="flex items-start gap-2">
        {canDrag ? (
          <button
            type="button"
            className="mt-0.5 flex min-h-11 min-w-11 shrink-0 cursor-grab items-center justify-center rounded text-gray-400 hover:text-gray-600 active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
            aria-label="Drag task"
            onClick={(e) => e.stopPropagation()}
            {...attributes}
            {...listeners}
          >
            <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M7 2a2 2 0 11.004 0 2 2 0 01-.004 0zM7 8a2 2 0 11.004 0 2 2 0 01-.004 0zM7 14a2 2 0 11.004 0 2 2 0 01-.004 0zM13 2a2 2 0 11.004 0 2 2 0 01-.004 0zM13 8a2 2 0 11.004 0 2 2 0 01-.004 0zM13 14a2 2 0 11.004 0 2 2 0 01-.004 0z" />
            </svg>
          </button>
        ) : (
          <div className="mt-0.5 min-h-11 min-w-11 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <TaskCardContent task={task} commentCount={commentCount} />
        </div>
        {(canEdit || canDelete) && (
          <TaskCardActions
            onEdit={() => onEdit(task)}
            onDelete={() => onDelete(task)}
            showEdit={canEdit}
            showDelete={canDelete}
          />
        )}
      </div>
    </div>
  )
}

export function TaskCardOverlay({ task }: { task: Task }) {
  const borderClass = getPriorityBorderClass(task.priority)
  return (
    <div
      className={`rounded-lg border-l-4 bg-white p-4 shadow-lg rotate-1 scale-105 ${borderClass}`}
    >
      <TaskCardContent task={task} />
    </div>
  )
}

function TaskCardContent({
  task,
  commentCount = 0,
}: {
  task: Task
  commentCount?: number
}) {
  return (
    <>
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 font-medium text-gray-900">{task.title}</h3>
        <PriorityBadge priority={task.priority} />
      </div>
      {task.description && (
        <p className="line-clamp-3 text-sm text-gray-600">{task.description}</p>
      )}
      {commentCount > 0 && (
        <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          {commentCount} comment{commentCount !== 1 ? 's' : ''}
        </p>
      )}
    </>
  )
}
