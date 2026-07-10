import Dexie from 'dexie'
import dexieCloud, { type DexieCloudTable } from 'dexie-cloud-addon'
import type { Comment } from '../types/comment'
import type { Task } from '../types/task'
import { CLOUD_DATABASE_URL, isCloudConfigured } from '../config/cloud'

export const DEFAULT_TEAM_REALM_ID = 'team-board'

export class KanbanDB extends Dexie {
  tasks!: DexieCloudTable<Task, 'id'>
  comments!: DexieCloudTable<Comment, 'id'>

  constructor() {
    super('KanbanDB', { addons: [dexieCloud] })
    this.version(1).stores({
      tasks: 'id, status, priority, position, createdAt, updatedAt',
    })
    this.version(2).stores({
      tasks: 'id, status, priority, position, createdAt, updatedAt',
      comments: 'id, taskId, createdAt',
    })
    this.version(3)
      .stores({
        tasks: '@id, realmId, status, priority, position, createdAt, updatedAt, owner',
        comments: '@id, taskId, realmId, createdAt, owner',
      })
      .upgrade(async (tx) => {
        const realmId = DEFAULT_TEAM_REALM_ID
        await tx
          .table('tasks')
          .toCollection()
          .modify((task: Task) => {
            task.realmId = task.realmId ?? realmId
            task.owner = task.owner ?? 'migration'
          })
        await tx
          .table('comments')
          .toCollection()
          .modify((comment: Comment) => {
            comment.realmId = comment.realmId ?? realmId
            comment.owner = comment.owner ?? 'migration'
          })
      })
    this.version(4).stores({
      tasks: '@id, owner, status, [owner+status], priority, position, createdAt, updatedAt',
      comments: '@id, taskId, owner, createdAt',
    })
    this.version(5).stores({
      tasks:
        '@id, realmId, owner, status, [owner+status], [realmId+status], priority, position, createdAt, updatedAt',
      comments: '@id, taskId, realmId, owner, createdAt',
    })
  }
}

export const db = new KanbanDB()

if (isCloudConfigured()) {
  db.cloud.configure({
    databaseUrl: CLOUD_DATABASE_URL,
    customLoginGui: true,
    // Must stay false: demo login calls db.open() before db.cloud.login().
    // requireAuth: true deadlocks open() until auth, which blocks sign-in.
    requireAuth: false,
    disableEagerSync: true,
  })
}