import { useMemo } from 'react'
import { useAuth } from '../auth/useAuth'
import { getLocalPermissions, type LocalPermissionChecker } from '../auth/localPermissions'
import type { AppRole } from '../constants/dummyUsers'
import type { Comment } from '../types/comment'
import type { Task } from '../types/task'

export interface BoardPermissions {
  canAddTask: boolean
  canAddComment: boolean
  canUpdateTask: (task?: Task, ...fields: string[]) => boolean
  canDeleteTask: (task?: Task) => boolean
  canUpdateComment: (comment?: Comment) => boolean
  canDeleteComment: (comment?: Comment) => boolean
  canDrag: boolean
  isViewer: boolean
  isAdmin: boolean
}

function fromLocal(local: LocalPermissionChecker): BoardPermissions {
  return {
    canAddTask: local.canAdd('tasks'),
    canAddComment: local.canAdd('comments'),
    canUpdateTask: (_task, ...fields) => local.canUpdate('tasks', ...fields),
    canDeleteTask: () => local.canDelete('tasks'),
    canUpdateComment: () => local.canUpdate('comments', 'body'),
    canDeleteComment: () => local.canDelete('comments'),
    canDrag: local.canUpdate('tasks', 'status', 'position'),
    isViewer: local.isViewer,
    isAdmin: local.isAdmin,
  }
}

export function useBoardPermissions(): BoardPermissions {
  const { user } = useAuth()
  const role = (user?.roles[0] ?? 'viewer') as AppRole

  return useMemo(() => fromLocal(getLocalPermissions(role)), [role])
}

export function useIsAdmin(): boolean {
  const { user } = useAuth()
  return user?.roles.includes('admin') ?? false
}
