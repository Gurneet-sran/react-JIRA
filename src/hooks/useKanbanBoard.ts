import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth } from '../auth/useAuth'
import { useOrg } from '../context/OrgProvider'
import { isCloudConfigured } from '../config/cloud'
import { db } from '../db/kanbanDB'
import type { Comment } from '../types/comment'
import type {
  BoardStatus,
  ModalMode,
  SaveStatus,
  Task,
  TaskFilters,
  TaskInput,
  TaskPriority,
  TaskStatus,
} from '../types/task'
import {
  claimOrphanTasksForUser,
  createTask,
  deleteTask,
  ensureTasksHaveRealm,
  getAllTasks,
  moveTask,
  reorderWithinColumn,
  updateTask,
} from '../services/taskRepository'
import { addComment, getAllCommentsForRealm } from '../services/commentRepository'
import { getCloudBootstrapPromise, waitForSyncSettled } from '../services/syncService'
import { getDummySession } from '../auth/dummySession'
import { groupTasksByStatus } from '../utils/sortTasks'
import { debugLog, debugSnapshot, debugTasksState } from '../utils/kanbanDebug'

const BOARD_BOOTSTRAP_TIMEOUT_MS = 12000

function matchesFilters(task: Task, filters: TaskFilters, userId: string | undefined): boolean {
  const search = filters.search.trim().toLowerCase()
  const matchesSearch =
    !search ||
    task.title.toLowerCase().includes(search) ||
    task.description.toLowerCase().includes(search)

  const matchesPriority =
    filters.priority === 'all' || task.priority === filters.priority

  const matchesMine =
    !filters.mineOnly || !userId || task.owner === userId

  return matchesSearch && matchesPriority && matchesMine
}

export function useKanbanBoard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth()
  const { activeOrg, isLoading: orgLoading } = useOrg()
  const userId = user?.id
  const realmId = activeOrg?.realmId

  const [bootstrapKey, setBootstrapKey] = useState(0)
  const [localBootstrapDone, setLocalBootstrapDone] = useState(false)
  const [pendingTasks, setPendingTasks] = useState<Task[] | null>(null)
  const [pendingComments, setPendingComments] = useState<Comment[] | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [filters, setFilters] = useState<TaskFilters>({
    search: '',
    priority: 'all',
    mineOnly: false,
  })
  const [modalMode, setModalMode] = useState<ModalMode>('closed')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>('todo')
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const liveTasks = useLiveQuery(
    async () => {
      if (!realmId) return []
      await db.open()
      const tasks = await getAllTasks(realmId)
      debugLog('useLiveQuery:tasks', { realmId, userId, count: tasks.length })
      return tasks
    },
    [realmId, userId],
    [],
  )

  const liveComments = useLiveQuery(
    async () => {
      if (!realmId) return []
      await db.open()
      return getAllCommentsForRealm(realmId)
    },
    [realmId],
    [],
  )

  const tasks = pendingTasks ?? liveTasks ?? []
  const comments = pendingComments ?? liveComments ?? []

  useEffect(() => {
    if (authLoading || orgLoading || !isAuthenticated || !userId || !realmId) return

    let cancelled = false
    setLocalBootstrapDone(false)
    setLoadError(false)
    setErrorMessage(null)
    setPendingTasks(null)
    setPendingComments(null)

    void (async () => {
      try {
        debugLog('useKanbanBoard:bootstrap:start', {
          userId,
          realmId,
          cloud: isCloudConfigured(),
        })
        await db.open()
        if (isCloudConfigured()) {
          await Promise.race([
            getCloudBootstrapPromise().then(() => waitForSyncSettled()),
            new Promise<void>((resolve) => setTimeout(resolve, BOARD_BOOTSTRAP_TIMEOUT_MS)),
          ])
        }
        const dummy = getDummySession()
        await claimOrphanTasksForUser(
          userId,
          dummy ? [dummy.id, dummy.email.trim().toLowerCase()] : [user?.email ?? ''],
        )
        await ensureTasksHaveRealm(realmId)
        await debugSnapshot('useKanbanBoard:bootstrap:done', realmId)
        if (!cancelled) setLocalBootstrapDone(true)
      } catch (err) {
        debugLog('useKanbanBoard:bootstrap:failed', {
          userId,
          realmId,
          error: err instanceof Error ? err.message : String(err),
        })
        console.error('[Kanban] Bootstrap failed:', err)
        if (!cancelled) {
          setLoadError(true)
          setErrorMessage('Failed to load tasks.')
          setLocalBootstrapDone(true)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, authLoading, orgLoading, userId, realmId, user?.email, bootstrapKey])

  const boardStatus: BoardStatus = useMemo(() => {
    if (authLoading || orgLoading || !userId || !realmId) return 'loading'
    if (!localBootstrapDone) return 'loading'
    if (loadError) return 'error'
    return 'ready'
  }, [authLoading, orgLoading, userId, realmId, localBootstrapDone, loadError])

  useEffect(() => {
    if (!userId || !realmId || !localBootstrapDone) return
    debugTasksState('useKanbanBoard:tasks-state', realmId, tasks, {
      source: pendingTasks !== null ? 'pending' : 'live',
      boardStatus,
      liveTaskCount: liveTasks?.length,
      filteredCount: tasks.filter((task) => matchesFilters(task, filters, userId)).length,
      totalTaskCount: tasks.length,
    })
  }, [tasks, userId, realmId, localBootstrapDone, pendingTasks, boardStatus, liveTasks, filters])

  useEffect(() => {
    if (saveStatus === 'saved') {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
      saveTimeoutRef.current = setTimeout(() => setSaveStatus('idle'), 2000)
    }
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    }
  }, [saveStatus])

  const filteredTasks = useMemo(
    () => tasks.filter((task) => matchesFilters(task, filters, userId)),
    [tasks, filters, userId],
  )

  const groupedTasks = useMemo(
    () => groupTasksByStatus(filteredTasks),
    [filteredTasks],
  )

  const commentCountByTaskId = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const comment of comments) {
      counts[comment.taskId] = (counts[comment.taskId] ?? 0) + 1
    }
    return counts
  }, [comments])

  const getCommentsForTask = useCallback(
    (taskId: string | undefined) => {
      if (!taskId) return []
      return comments.filter((c) => c.taskId === taskId)
    },
    [comments],
  )

  const handleAddComment = useCallback(
    async (taskId: string, body: string) => {
      if (!user) return
      const previous = comments
      const optimistic: Comment = {
        id: crypto.randomUUID(),
        taskId,
        authorName: user.name,
        authorAvatar: user.avatarUrl,
        body: body.trim(),
        createdAt: Date.now(),
        owner: user.id,
      }
      setPendingComments([...comments, optimistic])
      setSaveStatus('saving')
      setErrorMessage(null)
      try {
        await addComment({
          taskId,
          authorName: user.name,
          authorAvatar: user.avatarUrl,
          body,
        })
        setPendingComments(null)
        setSaveStatus('saved')
      } catch {
        setPendingComments(previous)
        setSaveStatus('error')
        setErrorMessage('Failed to save comment.')
      }
    },
    [comments, user],
  )

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.priority !== 'all' ||
    filters.mineOnly
  const filteredTaskCount = filteredTasks.length
  const totalTaskCount = tasks.length

  const runWithSave = useCallback(
    async (action: () => Promise<Task[]>, rollback: Task[]) => {
      if (!userId) return
      setSaveStatus('saving')
      setErrorMessage(null)
      try {
        const updated = await action()
        setPendingTasks(updated)
        setSaveStatus('saved')
        setPendingTasks(null)
      } catch (err) {
        console.error('[Kanban] Save failed:', err)
        setPendingTasks(rollback)
        setSaveStatus('error')
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to save changes.',
        )
        setPendingTasks(null)
      }
    },
    [userId],
  )

  const openCreateModal = useCallback((status: TaskStatus = 'todo') => {
    setDefaultStatus(status)
    setEditingTask(null)
    setModalMode('create')
  }, [])

  const openEditModal = useCallback((task: Task) => {
    setEditingTask(task)
    setDefaultStatus(task.status)
    setModalMode('edit')
  }, [])

  const closeModal = useCallback(() => {
    setModalMode('closed')
    setEditingTask(null)
  }, [])

  const openDeleteDialog = useCallback((task: Task) => {
    setTaskToDelete(task)
  }, [])

  const closeDeleteDialog = useCallback(() => {
    setTaskToDelete(null)
  }, [])

  const handleCreateTask = useCallback(
    async (input: TaskInput) => {
      if (!userId || !realmId) return
      const previous = tasks
      const optimistic: Task = {
        id: crypto.randomUUID(),
        title: input.title.trim(),
        description: input.description.trim(),
        status: input.status,
        priority: input.priority,
        position: tasks.filter((t) => t.status === input.status).length,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isSynced: false,
        realmId,
        owner: userId,
      }
      setPendingTasks([...tasks, optimistic])
      closeModal()
      await runWithSave(
        () => createTask(input).then(() => getAllTasks(realmId)),
        previous,
      )
    },
    [tasks, closeModal, runWithSave, userId, realmId],
  )

  const handleUpdateTask = useCallback(
    async (id: string, input: TaskInput) => {
      const previous = tasks
      setPendingTasks(
        tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                title: input.title.trim(),
                description: input.description.trim(),
                status: input.status,
                priority: input.priority,
                updatedAt: Date.now(),
              }
            : t,
        ),
      )
      closeModal()
      await runWithSave(
        () =>
          updateTask(id, {
            title: input.title.trim(),
            description: input.description.trim(),
            status: input.status,
            priority: input.priority,
          }),
        previous,
      )
    },
    [tasks, closeModal, runWithSave],
  )

  const handleDeleteTask = useCallback(async () => {
    if (!taskToDelete || !userId) return
    const previous = tasks
    const previousComments = comments
    const id = taskToDelete.id
    setPendingTasks(tasks.filter((t) => t.id !== id))
    setPendingComments(comments.filter((c) => c.taskId !== id))
    closeDeleteDialog()
    try {
      await deleteTask(id)
      setPendingTasks(null)
      setPendingComments(null)
      setSaveStatus('saved')
    } catch {
      setPendingTasks(previous)
      setPendingComments(previousComments)
      setSaveStatus('error')
      setErrorMessage('Failed to delete task.')
    }
  }, [taskToDelete, tasks, comments, closeDeleteDialog, userId])

  const handleMoveTask = useCallback(
    async (id: string, newStatus: TaskStatus, newPosition: number) => {
      const previous = tasks
      const task = tasks.find((t) => t.id === id)
      if (!task) return

      const without = tasks.filter((t) => t.id !== id)
      const targetColumn = without
        .filter((t) => t.status === newStatus)
        .sort((a, b) => a.position - b.position)
      targetColumn.splice(newPosition, 0, { ...task, status: newStatus })

      const sourceColumn = without
        .filter((t) => t.status === task.status)
        .sort((a, b) => a.position - b.position)

      const reindexed = [
        ...without.filter(
          (t) => t.status !== newStatus && t.status !== task.status,
        ),
        ...sourceColumn.map((t, i) => ({ ...t, position: i })),
        ...targetColumn.map((t, i) => ({ ...t, position: i, status: newStatus })),
      ]

      setPendingTasks(reindexed)
      await runWithSave(
        () => moveTask(id, newStatus, newPosition),
        previous,
      )
    },
    [tasks, runWithSave],
  )

  const handleReorderWithinColumn = useCallback(
    async (status: TaskStatus, orderedIds: string[]) => {
      if (!userId || !realmId) return
      const previous = tasks
      const otherTasks = tasks.filter((t) => t.status !== status)
      const reordered = orderedIds
        .map((id, index) => {
          const task = tasks.find((t) => t.id === id)
          return task ? { ...task, position: index } : null
        })
        .filter((t): t is Task => t !== null)

      setPendingTasks([...otherTasks, ...reordered])
      await runWithSave(
        () => reorderWithinColumn(status, orderedIds, realmId),
        previous,
      )
    },
    [tasks, runWithSave, userId, realmId],
  )

  const setSearch = useCallback((search: string) => {
    setFilters((prev) => ({ ...prev, search }))
  }, [])

  const setPriorityFilter = useCallback((priority: TaskPriority | 'all') => {
    setFilters((prev) => ({ ...prev, priority }))
  }, [])

  const setMineOnly = useCallback((mineOnly: boolean) => {
    setFilters((prev) => ({ ...prev, mineOnly }))
  }, [])

  const clearFilters = useCallback(() => {
    setFilters({ search: '', priority: 'all', mineOnly: false })
  }, [])

  const retryLoad = useCallback(() => {
    setLoadError(false)
    setBootstrapKey((key) => key + 1)
  }, [])

  const dismissError = useCallback(() => {
    setErrorMessage(null)
    if (saveStatus === 'error') setSaveStatus('idle')
  }, [saveStatus])

  return {
    boardStatus,
    saveStatus,
    filters,
    groupedTasks,
    hasActiveFilters,
    filteredTaskCount,
    totalTaskCount,
    modalMode,
    editingTask,
    defaultStatus,
    taskToDelete,
    errorMessage,
    commentCountByTaskId,
    getCommentsForTask,
    handleAddComment,
    openCreateModal,
    openEditModal,
    closeModal,
    openDeleteDialog,
    closeDeleteDialog,
    handleCreateTask,
    handleUpdateTask,
    handleDeleteTask,
    handleMoveTask,
    handleReorderWithinColumn,
    setSearch,
    setPriorityFilter,
    setMineOnly,
    clearFilters,
    retryLoad,
    dismissError,
  }
}

export type KanbanBoardState = ReturnType<typeof useKanbanBoard>
