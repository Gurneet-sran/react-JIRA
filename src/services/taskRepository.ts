import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import { getDummySession } from '../auth/dummySession'
import type { Task, TaskInput, TaskStatus } from '../types/task'
import { sortTasks } from '../utils/sortTasks'
import { getTeamRealmId } from './orgService'
import { syncToCloud } from './syncService'

const LEGACY_OWNERS = new Set(['migration', 'local-user'])

export async function getCurrentOwner(): Promise<string> {
  if (isCloudConfigured()) {
    const user = db.cloud.currentUser.value
    if (user?.isLoggedIn && user.userId && user.userId !== 'unauthorized') {
      return user.userId
    }
  }

  const dummy = getDummySession()
  if (dummy) {
    return isCloudConfigured()
      ? dummy.email.trim().toLowerCase()
      : dummy.id
  }

  return 'local-user'
}

/** Claim tasks with missing, legacy, or alternate dummy owner ids. */
export async function claimOrphanTasksForUser(
  userId: string,
  alternateOwnerIds: string[] = [],
): Promise<number> {
  await db.open()
  const realmId = await getTeamRealmId()
  const alternateOwners = new Set(
    [userId, userId.trim().toLowerCase(), ...alternateOwnerIds].filter(Boolean),
  )

  const orphans = await db.tasks
    .filter((task) => {
      if (!task.owner) return true
      if (LEGACY_OWNERS.has(task.owner)) return true
      if (alternateOwners.has(task.owner)) return true
      return false
    })
    .toArray()

  if (orphans.length === 0) return 0

  await db.transaction('rw', db.tasks, async () => {
    for (const task of orphans) {
      await db.tasks.update(task.id, {
        owner: userId,
        realmId: task.realmId ?? realmId,
      })
    }
  })

  return orphans.length
}

/** Assign realmId to tasks in the active org that are missing it. */
export async function ensureTasksHaveRealm(realmId: string): Promise<number> {
  await db.open()
  const missing = await db.tasks.filter((task) => !task.realmId).toArray()
  if (missing.length === 0) return 0

  await db.transaction('rw', db.tasks, async () => {
    for (const task of missing) {
      await db.tasks.update(task.id, { realmId })
    }
  })

  return missing.length
}

async function getNextPosition(status: TaskStatus, realmId: string): Promise<number> {
  const columnTasks = await db.tasks
    .where('[realmId+status]')
    .equals([realmId, status])
    .toArray()
    .catch(async () => {
      const all = await db.tasks.where('realmId').equals(realmId).toArray()
      return all.filter((t) => t.status === status)
    })

  if (columnTasks.length === 0) return 0
  return Math.max(...columnTasks.map((t) => t.position)) + 1
}

export async function getAllTasks(realmId: string): Promise<Task[]> {
  await db.open()
  const tasks = await db.tasks.where('realmId').equals(realmId).toArray()
  return sortTasks(tasks)
}

export async function getTasksByStatus(status: TaskStatus, realmId: string): Promise<Task[]> {
  const tasks = await db.tasks.where('realmId').equals(realmId).toArray()
  return sortTasks(tasks.filter((t) => t.status === status))
}

export async function createTask(input: TaskInput): Promise<Task> {
  await db.open()

  const now = Date.now()
  const owner = await getCurrentOwner()
  const realmId = await getTeamRealmId()
  const id = db.tasks.newId()

  await db.tasks.add({
    id,
    title: input.title.trim(),
    description: input.description.trim(),
    status: input.status,
    priority: input.priority,
    position: await getNextPosition(input.status, realmId),
    createdAt: now,
    updatedAt: now,
    isSynced: false,
    realmId,
    owner,
  })

  const created = await db.tasks.get(id)
  if (!created) {
    throw new Error('Task was created but could not be read back.')
  }
  await syncToCloud()
  return created
}

export async function updateTask(
  id: string,
  patch: Partial<Omit<Task, 'id' | 'createdAt'>>,
): Promise<Task[]> {
  await db.open()
  const existing = await db.tasks.get(id)
  if (!existing) throw new Error('Task not found')
  const realmId = existing.realmId ?? (await getTeamRealmId())
  if (!existing.owner) throw new Error('Task has no owner')

  if (patch.status && patch.status !== existing.status) {
    const targetTasks = await getTasksByStatus(patch.status, realmId)
    const newPosition = targetTasks.length
    await db.tasks.update(id, {
      ...patch,
      realmId,
      position: newPosition,
      updatedAt: Date.now(),
    })
    const sourceTasks = (await getTasksByStatus(existing.status, realmId)).filter(
      (t) => t.id !== id,
    )
    await reindexColumn(sourceTasks.map((t) => t.id))
    await syncToCloud()
    return getAllTasks(realmId)
  }

  await db.tasks.update(id, {
    ...patch,
    realmId,
    updatedAt: Date.now(),
  })
  await syncToCloud()
  return getAllTasks(realmId)
}

export async function deleteTask(id: string): Promise<void> {
  await db.open()
  await db.transaction('rw', db.tasks, db.comments, async () => {
    await db.comments.where('taskId').equals(id).delete()
    await db.tasks.delete(id)
  })
  await syncToCloud()
}

async function reindexColumn(orderedIds: string[]): Promise<void> {
  await db.transaction('rw', db.tasks, async () => {
    await Promise.all(
      orderedIds.map((id, index) =>
        db.tasks.update(id, { position: index, updatedAt: Date.now() }),
      ),
    )
  })
}

export async function moveTask(
  id: string,
  newStatus: TaskStatus,
  newPosition: number,
): Promise<Task[]> {
  const existing = await db.tasks.get(id)
  if (!existing?.owner) throw new Error('Task not found')

  const realmId = existing.realmId ?? (await getTeamRealmId())
  const allTasks = await getAllTasks(realmId)
  const task = allTasks.find((t) => t.id === id)
  if (!task) throw new Error('Task not found')

  const sourceStatus = task.status
  const sourceTasks = allTasks
    .filter((t) => t.status === sourceStatus && t.id !== id)
    .sort((a, b) => a.position - b.position)

  const targetTasks = allTasks
    .filter((t) => t.status === newStatus && t.id !== id)
    .sort((a, b) => a.position - b.position)

  targetTasks.splice(newPosition, 0, { ...task, status: newStatus })

  await db.transaction('rw', db.tasks, async () => {
    await db.tasks.update(id, {
      status: newStatus,
      position: newPosition,
      realmId,
      updatedAt: Date.now(),
    })

    await Promise.all(
      sourceTasks.map((t, index) =>
        db.tasks.update(t.id, { position: index, updatedAt: Date.now() }),
      ),
    )

    await Promise.all(
      targetTasks.map((t, index) =>
        db.tasks.update(t.id, {
          status: newStatus,
          position: index,
          updatedAt: Date.now(),
        }),
      ),
    )
  })

  await syncToCloud()
  return getAllTasks(realmId)
}

export async function reorderWithinColumn(
  _status: TaskStatus,
  orderedIds: string[],
  realmId: string,
): Promise<Task[]> {
  await reindexColumn(orderedIds)
  await syncToCloud()
  return getAllTasks(realmId)
}
