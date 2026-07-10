export type TaskStatus = 'todo' | 'in_progress' | 'done'

export type TaskPriority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  position: number
  createdAt: number
  updatedAt: number
  isSynced: boolean
  realmId?: string
  owner?: string
}

export interface TaskInput {
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
}

export interface TaskFilters {
  search: string
  priority: TaskPriority | 'all'
  mineOnly: boolean
}

export type BoardStatus = 'loading' | 'ready' | 'error'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export type ModalMode = 'closed' | 'create' | 'edit'
