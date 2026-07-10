import type { TaskPriority } from '../../types/task'
import { PRIORITY_LABELS } from '../../constants/columns'

const priorityStyles: Record<
  TaskPriority,
  { badge: string; border: string }
> = {
  high: {
    badge: 'bg-red-100 text-red-700 border-red-200',
    border: 'border-red-500',
  },
  medium: {
    badge: 'bg-amber-100 text-amber-700 border-amber-200',
    border: 'border-amber-500',
  },
  low: {
    badge: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    border: 'border-emerald-500',
  },
}

interface PriorityBadgeProps {
  priority: TaskPriority
  className?: string
}

export function PriorityBadge({ priority, className = '' }: PriorityBadgeProps) {
  const styles = priorityStyles[priority]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${styles.badge} ${className}`}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  )
}
