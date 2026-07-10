import type { Comment } from '../../types/comment'
import { formatCommentDate } from '../../utils/formatDate'
import { Avatar } from './Avatar'

interface CommentItemProps {
  comment: Comment
}

export function CommentItem({ comment }: CommentItemProps) {
  return (
    <article className="flex gap-3">
      <Avatar name={comment.authorName} src={comment.authorAvatar} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold text-gray-900">{comment.authorName}</span>
          <time
            dateTime={new Date(comment.createdAt).toISOString()}
            className="text-xs text-gray-500"
          >
            {formatCommentDate(comment.createdAt)}
          </time>
        </div>
        <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-gray-700">
          {comment.body}
        </p>
      </div>
    </article>
  )
}
