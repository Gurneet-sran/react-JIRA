interface ColumnResizeHandleProps {
  onPointerDown: (clientX: number) => void
  isActive: boolean
}

export function ColumnResizeHandle({
  onPointerDown,
  isActive,
}: ColumnResizeHandleProps) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize columns"
      className={`group relative hidden w-3 shrink-0 cursor-col-resize items-center justify-center md:flex ${isActive ? 'z-10' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault()
        onPointerDown(e.clientX)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
    >
      <div
        className={`h-16 w-1 rounded-full transition-colors duration-150 ${
          isActive
            ? 'bg-blue-500'
            : 'bg-gray-300 group-hover:bg-gray-400 group-active:bg-blue-500'
        }`}
      />
    </div>
  )
}
