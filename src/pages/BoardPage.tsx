import { KanbanBoard } from '../components/layout/KanbanBoard'
import { useKanbanBoard } from '../hooks/useKanbanBoard'

export function BoardPage() {
  const board = useKanbanBoard()
  return <KanbanBoard board={board} />
}
