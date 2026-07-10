import type { TaskStatus } from '../types/task'

export interface ColumnConfig {
  id: TaskStatus
  title: string
}

export const COLUMNS: ColumnConfig[] = [
  { id: 'todo', title: 'To Do' },
  { id: 'in_progress', title: 'In Progress' },
  { id: 'done', title: 'Done' },
]

export const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

export const TITLE_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 1000
