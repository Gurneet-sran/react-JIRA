import { COLUMNS } from '../../constants/columns'

export function LoadingBoard() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {COLUMNS.map((column) => (
        <div key={column.id} className="animate-pulse rounded-lg bg-gray-200 p-4">
          <div className="mb-4 h-6 w-24 rounded bg-gray-300" />
          <div className="space-y-3">
            <div className="h-24 rounded-lg bg-gray-300" />
            <div className="h-24 rounded-lg bg-gray-300" />
            <div className="h-24 rounded-lg bg-gray-300" />
          </div>
        </div>
      ))}
    </div>
  )
}
