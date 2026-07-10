import type { TaskPriority } from '../../types/task'

const priorityBorderClasses: Record<TaskPriority, string> = {
  high: 'border-red-500',
  medium: 'border-amber-500',
  low: 'border-emerald-500',
}

export function getPriorityBorderClass(priority: TaskPriority): string {
  return priorityBorderClasses[priority]
}
