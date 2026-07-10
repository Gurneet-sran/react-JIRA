import { db } from '../db/kanbanDB'
import { isCloudConfigured } from '../config/cloud'
import { getDummySession } from '../auth/dummySession'
import type { Comment, CommentInput } from '../types/comment'
import { getTeamRealmId } from './orgService'
import { syncToCloud } from './syncService'

async function getCurrentOwner(): Promise<string> {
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

export async function getAllCommentsForRealm(realmId: string): Promise<Comment[]> {
  await db.open()
  const comments = await db.comments
    .where('realmId')
    .equals(realmId)
    .toArray()
    .catch(async () => {
      const taskIds = new Set(
        (await db.tasks.where('realmId').equals(realmId).toArray()).map((task) => task.id),
      )
      if (taskIds.size === 0) return []
      return db.comments.filter((comment) => taskIds.has(comment.taskId)).toArray()
    })
  return comments.sort((a, b) => a.createdAt - b.createdAt)
}

export async function getCommentsForTask(taskId: string): Promise<Comment[]> {
  return db.comments.where('taskId').equals(taskId).sortBy('createdAt')
}

export async function addComment(input: CommentInput): Promise<Comment> {
  await db.open()
  const owner = await getCurrentOwner()
  const task = await db.tasks.get(input.taskId)
  const realmId = task?.realmId ?? (await getTeamRealmId())
  const id = db.comments.newId()

  await db.comments.add({
    id,
    taskId: input.taskId,
    authorName: input.authorName.trim(),
    authorAvatar: input.authorAvatar,
    body: input.body.trim(),
    createdAt: Date.now(),
    realmId,
    owner,
  })

  const created = await db.comments.get(id)
  if (!created) {
    throw new Error('Comment was created but could not be read back.')
  }
  await syncToCloud()
  return created
}

export async function deleteCommentsForTask(taskId: string): Promise<void> {
  await db.comments.where('taskId').equals(taskId).delete()
}
