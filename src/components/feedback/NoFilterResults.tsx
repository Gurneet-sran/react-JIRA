interface NoFilterResultsProps {
  onClearFilters: () => void
}

export function NoFilterResults({ onClearFilters }: NoFilterResultsProps) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-lg bg-white p-12 text-center shadow-sm">
      <p className="text-lg font-medium text-gray-900">No tasks match your filters</p>
      <p className="mt-2 text-sm text-gray-600">Try adjusting your search or priority filter.</p>
      <button
        type="button"
        onClick={onClearFilters}
        className="mt-4 rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 transition-colors duration-200 hover:bg-gray-300 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
      >
        Clear filters
      </button>
    </div>
  )
}
