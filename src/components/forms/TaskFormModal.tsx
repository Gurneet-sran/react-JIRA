import { useEffect, useRef, useState } from 'react'
import { CommentSection } from '../comments/CommentSection'
import { COLUMNS, DESCRIPTION_MAX_LENGTH, PRIORITY_LABELS, TITLE_MAX_LENGTH } from '../../constants/columns'
import type { Comment } from '../../types/comment'
import type { SaveStatus, Task, TaskInput, TaskPriority, TaskStatus } from '../../types/task'
import { validateTaskInput } from '../../utils/validation'

interface TaskFormModalProps {
  mode: 'create' | 'edit'
  task: Task | null
  defaultStatus: TaskStatus
  saveStatus: SaveStatus
  comments: Comment[]
  readOnly?: boolean
  canAddComment?: boolean
  onSubmit: (input: TaskInput) => void
  onAddComment: (body: string) => void
  onClose: () => void
}

const emptyForm: TaskInput = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
}

export function TaskFormModal({
  mode,
  task,
  defaultStatus,
  saveStatus,
  comments,
  readOnly = false,
  canAddComment = true,
  onSubmit,
  onAddComment,
  onClose,
}: TaskFormModalProps) {
  const [form, setForm] = useState<TaskInput>(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const titleRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mode === 'edit' && task) {
      setForm({
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
      })
    } else {
      setForm({ ...emptyForm, status: defaultStatus })
    }
    setErrors({})
    setTimeout(() => titleRef.current?.focus(), 0)
  }, [mode, task, defaultStatus])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = validateTaskInput(form)
    if (!result.valid) {
      setErrors(result.errors as Record<string, string>)
      return
    }
    onSubmit(form)
  }

  const isSaving = saveStatus === 'saving'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-title"
        className={`w-full rounded-xl bg-white p-6 shadow-xl ${mode === 'edit' ? 'max-w-lg' : 'max-w-md'} max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="task-form-title" className="mb-4 text-xl font-bold text-gray-900">
          {readOnly ? 'View Task' : mode === 'create' ? 'Add Task' : 'Edit Task'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="mb-1 block text-sm font-medium text-gray-700">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              ref={titleRef}
              id="task-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              readOnly={readOnly}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none ${errors.title ? 'border-red-500' : 'border-gray-300'} ${readOnly ? 'bg-gray-50' : ''}`}
              maxLength={TITLE_MAX_LENGTH}
            />
            <div className="mt-1 flex justify-between">
              {errors.title ? (
                <span className="text-sm text-red-600">{errors.title}</span>
              ) : (
                <span />
              )}
              <span className={`text-xs ${form.title.length >= TITLE_MAX_LENGTH ? 'text-red-600' : 'text-gray-400'}`}>
                {form.title.length}/{TITLE_MAX_LENGTH}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="task-description" className="mb-1 block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              id="task-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              readOnly={readOnly}
              rows={4}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none ${errors.description ? 'border-red-500' : 'border-gray-300'} ${readOnly ? 'bg-gray-50' : ''}`}
              maxLength={DESCRIPTION_MAX_LENGTH}
            />
            <div className="mt-1 flex justify-between">
              {errors.description ? (
                <span className="text-sm text-red-600">{errors.description}</span>
              ) : (
                <span />
              )}
              <span className={`text-xs ${form.description.length >= DESCRIPTION_MAX_LENGTH ? 'text-red-600' : 'text-gray-400'}`}>
                {form.description.length}/{DESCRIPTION_MAX_LENGTH}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="task-status" className="mb-1 block text-sm font-medium text-gray-700">
              Column
            </label>
            <select
              id="task-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
              disabled={readOnly}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-gray-50"
            >
              {COLUMNS.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-priority" className="mb-1 block text-sm font-medium text-gray-700">
              Priority
            </label>
            <select
              id="task-priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
              disabled={readOnly}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-gray-50"
            >
              {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 transition-colors duration-200 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
            >
              {readOnly ? 'Close' : 'Cancel'}
            </button>
            {!readOnly && (
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving && (
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                )}
                {mode === 'create' ? 'Add Task' : 'Save Changes'}
              </button>
            )}
          </div>
        </form>

        {mode === 'edit' && task && (
          <CommentSection
            comments={comments}
            saveStatus={saveStatus}
            canAddComment={canAddComment}
            onAddComment={onAddComment}
          />
        )}
      </div>
    </div>
  )
}
