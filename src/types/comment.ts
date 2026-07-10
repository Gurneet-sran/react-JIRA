export interface Comment {
  id: string
  taskId: string
  authorName: string
  authorAvatar: string
  body: string
  createdAt: number
  realmId?: string
  owner?: string
}

export interface CommentInput {
  taskId: string
  authorName: string
  authorAvatar: string
  body: string
}

export const COMMENT_MAX_LENGTH = 500
