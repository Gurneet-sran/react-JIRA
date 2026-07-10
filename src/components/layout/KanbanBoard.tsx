import { useState } from 'react'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { COLUMNS } from '../../constants/columns'
import { useBoardPermissions } from '../../hooks/usePermissions'
import type { KanbanBoardState } from '../../hooks/useKanbanBoard'
import type { Task, TaskStatus } from '../../types/task'
import { DeleteConfirmDialog } from '../dialogs/DeleteConfirmDialog'
import { EmptyState } from '../feedback/EmptyState'
import { LoadingBoard } from '../feedback/LoadingBoard'
import { NoFilterResults } from '../feedback/NoFilterResults'
import { TaskFormModal } from '../forms/TaskFormModal'
import { TaskCardOverlay } from '../tasks/TaskCard'
import { BoardHeader } from './BoardHeader'
import { ResizableColumnBoard } from './ResizableColumnBoard'

interface KanbanBoardProps {
  board: KanbanBoardState
}

export function KanbanBoard({ board }: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const permissions = useBoardPermissions()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const findTask = (id: string): Task | undefined => {
    for (const status of Object.keys(board.groupedTasks) as TaskStatus[]) {
      const task = board.groupedTasks[status].find((t) => t.id === id)
      if (task) return task
    }
    return undefined
  }

  const findColumnForTask = (id: string): TaskStatus | undefined => {
    for (const status of Object.keys(board.groupedTasks) as TaskStatus[]) {
      if (board.groupedTasks[status].some((t) => t.id === id)) return status
    }
    return undefined
  }

  const handleDragStart = (event: DragStartEvent) => {
    if (!permissions.canDrag) return
    const task = findTask(String(event.active.id))
    setActiveTask(task ?? null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null)
    if (!permissions.canDrag) return

    const { active, over } = event
    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)

    const sourceColumn = findColumnForTask(activeId)
    if (!sourceColumn) return

    const isOverColumn = COLUMNS.some((c) => c.id === overId)
    const targetColumn = isOverColumn ? (overId as TaskStatus) : findColumnForTask(overId)
    if (!targetColumn) return

    const sourceTasks = board.groupedTasks[sourceColumn]
    const activeIndex = sourceTasks.findIndex((t) => t.id === activeId)

    if (sourceColumn === targetColumn) {
      if (isOverColumn) return
      const overIndex = sourceTasks.findIndex((t) => t.id === overId)
      if (overIndex === -1 || activeIndex === overIndex) return
      const reordered = arrayMove(sourceTasks, activeIndex, overIndex)
      void board.handleReorderWithinColumn(
        sourceColumn,
        reordered.map((t) => t.id),
      )
    } else {
      const targetTasks = board.groupedTasks[targetColumn]
      let newPosition = targetTasks.length
      if (!isOverColumn) {
        const overIndex = targetTasks.findIndex((t) => t.id === overId)
        if (overIndex !== -1) newPosition = overIndex
      }
      void board.handleMoveTask(activeId, targetColumn, newPosition)
    }
  }

  if (board.boardStatus === 'loading') {
    return (
      <main className="min-h-svh bg-gray-100 p-6">
        <BoardHeader board={board} />
        <LoadingBoard />
      </main>
    )
  }

  if (board.boardStatus === 'error' && board.totalTaskCount === 0) {
    return (
      <main className="min-h-svh bg-gray-100 p-6">
        <BoardHeader board={board} />
      </main>
    )
  }

  const boardContent = (
    <>
      {board.totalTaskCount === 0 && !board.hasActiveFilters && (
        <EmptyState
          variant="board"
          onAddTask={permissions.canAddTask ? () => board.openCreateModal() : undefined}
        />
      )}

      {board.hasActiveFilters && board.filteredTaskCount === 0 && board.totalTaskCount > 0 && (
        <NoFilterResults onClearFilters={board.clearFilters} />
      )}

      {(board.totalTaskCount > 0 || board.hasActiveFilters) &&
        !(board.hasActiveFilters && board.filteredTaskCount === 0) && (
          <ResizableColumnBoard board={board} />
        )}
    </>
  )

  return (
    <main className="min-h-svh bg-gray-100 p-6">
      <BoardHeader board={board} />

      {permissions.canDrag ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          {boardContent}
          <DragOverlay>
            {activeTask ? <TaskCardOverlay task={activeTask} /> : null}
          </DragOverlay>
        </DndContext>
      ) : (
        boardContent
      )}

      {board.modalMode !== 'closed' && (
        <TaskFormModal
          mode={board.modalMode}
          task={board.editingTask}
          defaultStatus={board.defaultStatus}
          saveStatus={board.saveStatus}
          comments={board.getCommentsForTask(board.editingTask?.id)}
          readOnly={board.modalMode === 'edit' && !permissions.canUpdateTask()}
          canAddComment={permissions.canAddComment}
          onSubmit={(input) => {
            if (board.modalMode === 'edit' && board.editingTask) {
              void board.handleUpdateTask(board.editingTask.id, input)
            } else {
              void board.handleCreateTask(input)
            }
          }}
          onAddComment={(body) => {
            if (board.editingTask) {
              void board.handleAddComment(board.editingTask.id, body)
            }
          }}
          onClose={board.closeModal}
        />
      )}

      {board.taskToDelete && (
        <DeleteConfirmDialog
          task={board.taskToDelete}
          saveStatus={board.saveStatus}
          onConfirm={() => void board.handleDeleteTask()}
          onClose={board.closeDeleteDialog}
        />
      )}
    </main>
  )
}
