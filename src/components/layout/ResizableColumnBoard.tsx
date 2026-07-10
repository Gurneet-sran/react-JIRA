import { Fragment, type CSSProperties } from 'react'
import { COLUMNS } from '../../constants/columns'
import { useResizableColumns } from '../../hooks/useResizableColumns'
import { useBoardPermissions } from '../../hooks/usePermissions'
import type { KanbanBoardState } from '../../hooks/useKanbanBoard'
import { Column } from './Column'
import { ColumnResizeHandle } from './ColumnResizeHandle'

interface ResizableColumnBoardProps {
  board: KanbanBoardState
}

export function ResizableColumnBoard({ board }: ResizableColumnBoardProps) {
  const { widths, containerRef, startResize, isResizing, activeHandleIndex } =
    useResizableColumns(COLUMNS.length)
  const permissions = useBoardPermissions()

  return (
    <div
      ref={containerRef}
      className={`flex flex-col gap-6 md:flex-row md:items-stretch md:gap-0 ${isResizing ? 'select-none' : ''}`}
    >
      {COLUMNS.map((column, index) => (
        <Fragment key={column.id}>
          <div
            className="column-panel min-w-0 shrink-0"
            style={{ '--flex-grow': widths[index] } as CSSProperties}
          >
            <Column
              column={column}
              tasks={board.groupedTasks[column.id]}
              commentCountByTaskId={board.commentCountByTaskId}
              canAddTask={permissions.canAddTask}
              canEditTask={permissions.canUpdateTask()}
              canDeleteTask={permissions.canDeleteTask()}
              canDrag={permissions.canDrag}
              onAddTask={board.openCreateModal}
              onEditTask={board.openEditModal}
              onDeleteTask={board.openDeleteDialog}
            />
          </div>
          {index < COLUMNS.length - 1 && (
            <ColumnResizeHandle
              isActive={activeHandleIndex === index}
              onPointerDown={(clientX) => startResize(index, clientX)}
            />
          )}
        </Fragment>
      ))}
    </div>
  )
}
