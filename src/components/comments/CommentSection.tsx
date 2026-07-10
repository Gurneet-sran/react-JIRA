import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import type { Comment } from '../../types/comment'
import { COMMENT_MAX_LENGTH } from '../../types/comment'
import { Avatar } from './Avatar'
import { CommentItem } from './CommentItem'

interface CommentSectionProps {
  comments: Comment[]
  saveStatus: 'idle' | 'saving' | 'saved' | 'error'
  canAddComment?: boolean
  onAddComment: (body: string) => void
}

export function CommentSection({
  comments,
  saveStatus,
  canAddComment = true,
  onAddComment,
}: CommentSectionProps) {
  const { user } = useAuth()
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = body.trim()
    if (!trimmed) {
      setError('Comment cannot be empty.')
      return
    }
    if (trimmed.length > COMMENT_MAX_LENGTH) {
      setError(`Comment must be ${COMMENT_MAX_LENGTH} characters or fewer.`)
      return
    }
    setError(null)
    onAddComment(trimmed)
    setBody('')
  }

  const isSaving = saveStatus === 'saving'
  const authorName = user?.name ?? 'User'
  const authorAvatar = user?.avatarUrl ?? ''

  return (
    <section className="border-t border-gray-200 pt-5">
      <h3 className="mb-4 text-sm font-semibold text-gray-900">
        Comments {comments.length > 0 && `(${comments.length})`}
      </h3>

      {comments.length === 0 ? (
        <p className="mb-4 text-sm text-gray-500">No comments yet. Be the first to leave one.</p>
      ) : (
        <ul className="mb-5 max-h-48 space-y-4 overflow-y-auto column-scroll pr-1">
          {comments.map((comment) => (
            <li key={comment.id}>
              <CommentItem comment={comment} />
            </li>
          ))}
        </ul>
      )}

      {canAddComment && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-3">
            <Avatar
              name={authorName}
              src={authorAvatar}
              size={36}
              className="mt-1"
            />
            <div className="min-w-0 flex-1">
              <label htmlFor="comment-body" className="sr-only">
                Add a comment
              </label>
              <textarea
                id="comment-body"
                value={body}
                onChange={(e) => {
                  setBody(e.target.value)
                  if (error) setError(null)
                }}
                rows={3}
                placeholder="Write a comment..."
                maxLength={COMMENT_MAX_LENGTH}
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none ${error ? 'border-red-500' : 'border-gray-300'}`}
              />
              <div className="mt-1 flex justify-between">
                {error ? (
                  <span className="text-xs text-red-600">{error}</span>
                ) : (
                  <span />
                )}
                <span
                  className={`text-xs ${body.length >= COMMENT_MAX_LENGTH ? 'text-red-600' : 'text-gray-400'}`}
                >
                  {body.length}/{COMMENT_MAX_LENGTH}
                </span>
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving || !body.trim()}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-gray-800 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              Post comment
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
