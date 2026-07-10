import type { AppRole } from '../constants/dummyUsers'

export interface LocalPermissionChecker {
  canAdd: (table: 'tasks' | 'comments') => boolean
  canUpdate: (table: 'tasks' | 'comments', ...fields: string[]) => boolean
  canDelete: (table: 'tasks' | 'comments') => boolean
  isViewer: boolean
  isAdmin: boolean
}

const TASK_UPDATE_FIELDS: Record<AppRole, string[] | '*'> = {
  admin: '*',
  editor: '*',
  contributor: ['title', 'description', 'status', 'priority', 'position'],
  viewer: [],
}

export function getLocalPermissions(role: AppRole): LocalPermissionChecker {
  const canAdd = role !== 'viewer'
  const canDelete = role === 'admin' || role === 'editor'
  const taskFields = TASK_UPDATE_FIELDS[role]

  return {
    canAdd: (table) => canAdd && (table === 'tasks' || table === 'comments'),
    canUpdate: (table, ...fields) => {
      if (role === 'viewer') return false
      if (role === 'admin' || role === 'editor') return true
      if (table === 'comments') {
        return fields.length === 0 || fields.every((f) => f === 'body')
      }
      if (fields.length === 0) return true
      return fields.every((f) =>
        (taskFields as string[]).includes(f),
      )
    },
    canDelete: (table) => canDelete && (table === 'tasks' || table === 'comments'),
    isViewer: role === 'viewer',
    isAdmin: role === 'admin',
  }
}
