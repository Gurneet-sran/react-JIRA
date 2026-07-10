import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import type { Task } from '../types/task'

const PREFIX = '[Kanban Debug]'
const LOGIN_PREFIX = '[Kanban Login]'

declare global {
  interface Window {
    __kanbanLoginLogs?: Array<{ ts: string; step: string; data?: Record<string, unknown> }>
  }
}

let loginTraceStartMs: number | null = null

function pushLoginLog(step: string, level: 'log' | 'warn', data?: Record<string, unknown>): void {
  const elapsedMs = loginTraceStartMs === null ? undefined : Date.now() - loginTraceStartMs
  const entry = {
    ts: new Date().toISOString(),
    step,
    ...(data === undefined ? {} : { data: { ...data, ...(elapsedMs === undefined ? {} : { elapsedMs }) } }),
  }

  if (typeof window !== 'undefined') {
    window.__kanbanLoginLogs = window.__kanbanLoginLogs ?? []
    window.__kanbanLoginLogs.push(entry)
  }

  const payload = entry.data
  if (level === 'warn') {
    if (payload !== undefined) console.warn(LOGIN_PREFIX, step, payload)
    else console.warn(LOGIN_PREFIX, step)
  } else {
    if (payload !== undefined) console.log(LOGIN_PREFIX, step, payload)
    else console.log(LOGIN_PREFIX, step)
  }
}

export function startLoginTrace(email: string): void {
  loginTraceStartMs = Date.now()
  if (typeof window !== 'undefined') {
    window.__kanbanLoginLogs = []
  }
  loginDebugLog('trace:start', { email })
  loginDebugLog('trace:hint', {
    tip: 'Filter console by "[Kanban Login]" or run window.__kanbanLoginLogs',
  })
}

export function loginDebugLog(step: string, data?: Record<string, unknown>): void {
  pushLoginLog(step, 'log', data)
}

export function loginDebugWarn(step: string, data?: Record<string, unknown>): void {
  pushLoginLog(step, 'warn', data)
}

export function endLoginTrace(outcome: 'success' | 'error', data?: Record<string, unknown>): void {
  loginDebugLog(`trace:${outcome}`, data)
  loginTraceStartMs = null
}

export function debugLog(message: string, data?: Record<string, unknown>): void {
  if (data !== undefined) {
    console.log(PREFIX, message, data)
  } else {
    console.log(PREFIX, message)
  }
}

export function debugWarn(message: string, data?: Record<string, unknown>): void {
  if (data !== undefined) {
    console.warn(PREFIX, message, data)
  } else {
    console.warn(PREFIX, message)
  }
}

export function debugTasksState(
  label: string,
  realmId: string | undefined,
  tasks: Task[],
  extra?: Record<string, unknown>,
): void {
  debugLog(label, {
    realmId,
    activeOrgRealm: sessionStorage.getItem('kanban-active-org-realm'),
    taskCount: tasks.length,
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      realmId: task.realmId,
      position: task.position,
      owner: task.owner,
    })),
    ...extra,
  })
}

export async function debugSnapshot(label: string, realmId?: string): Promise<void> {
  await db.open()

  const allTasks = await db.tasks.toArray()
  const tasksByRealm: Record<string, number> = {}
  for (const task of allTasks) {
    const key = task.realmId ?? '(no realm)'
    tasksByRealm[key] = (tasksByRealm[key] ?? 0) + 1
  }

  const members = await db.members.toArray()
  const membersByRealm: Record<string, Array<{ id: string; email: string }>> = {}
  for (const member of members) {
    const key = member.realmId ?? '(no realm)'
    const group = membersByRealm[key] ?? []
    group.push({
      id: member.id ?? '(no id)',
      email: member.email ?? '(no email)',
    })
    membersByRealm[key] = group
  }

  const realms = await db.realms.toArray()
  const cloudUser = isCloudConfigured() ? db.cloud.currentUser.value : null
  const syncState = isCloudConfigured() ? db.cloud.syncState.value : null

  debugLog(label, {
    realmId,
    activeOrgRealm: sessionStorage.getItem('kanban-active-org-realm'),
    totalTasks: allTasks.length,
    tasks: allTasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      realmId: task.realmId,
      position: task.position,
    })),
    tasksByRealm,
    realmTaskCount: realmId
      ? allTasks.filter((task) => task.realmId === realmId).length
      : undefined,
    membersByRealm,
    realms: realms.map((realm) => ({
      realmId: realm.realmId,
      name: realm.name,
      owner: realm.owner,
    })),
    cloudUser: cloudUser
      ? { email: cloudUser.email, userId: cloudUser.userId, isLoggedIn: cloudUser.isLoggedIn }
      : null,
    syncState,
  })
}
