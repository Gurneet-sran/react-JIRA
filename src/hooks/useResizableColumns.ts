import { useCallback, useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'kanban-column-widths'
const DEFAULT_WIDTHS = [33.33, 33.33, 33.34]
const MIN_WIDTH_PERCENT = 15

function loadWidths(columnCount: number): number[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return [...DEFAULT_WIDTHS]
    const parsed: unknown = JSON.parse(stored)
    if (
      Array.isArray(parsed) &&
      parsed.length === columnCount &&
      parsed.every((w) => typeof w === 'number' && w >= MIN_WIDTH_PERCENT)
    ) {
      const sum = parsed.reduce((a: number, b: number) => a + b, 0)
      if (Math.abs(sum - 100) < 1) return parsed as number[]
    }
  } catch {
    // ignore invalid stored value
  }
  return [...DEFAULT_WIDTHS]
}

export function useResizableColumns(columnCount: number) {
  const [widths, setWidths] = useState<number[]>(() => loadWidths(columnCount))
  const [isResizing, setIsResizing] = useState(false)
  const [activeHandleIndex, setActiveHandleIndex] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    index: number
    startX: number
    startWidths: number[]
  } | null>(null)

  const startResize = useCallback((index: number, clientX: number) => {
    dragRef.current = { index, startX: clientX, startWidths: [...widths] }
    setActiveHandleIndex(index)
    setIsResizing(true)
  }, [widths])

  const stopResize = useCallback(() => {
    if (!dragRef.current) return
    dragRef.current = null
    setActiveHandleIndex(null)
    setIsResizing(false)
    setWidths((current) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
      return current
    })
  }, [])

  useEffect(() => {
    if (!isResizing) return

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current
      const container = containerRef.current
      if (!drag || !container) return

      const containerWidth = container.offsetWidth
      if (containerWidth === 0) return

      const deltaPercent = ((e.clientX - drag.startX) / containerWidth) * 100
      const left = drag.startWidths[drag.index] + deltaPercent
      const right = drag.startWidths[drag.index + 1] - deltaPercent

      if (left < MIN_WIDTH_PERCENT || right < MIN_WIDTH_PERCENT) return

      setWidths((prev) => {
        const next = [...prev]
        next[drag.index] = left
        next[drag.index + 1] = right
        return next
      })
    }

    const handlePointerUp = () => stopResize()

    document.addEventListener('pointermove', handlePointerMove)
    document.addEventListener('pointerup', handlePointerUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    return () => {
      document.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('pointerup', handlePointerUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, stopResize])

  const resetWidths = useCallback(() => {
    setWidths([...DEFAULT_WIDTHS])
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  return {
    widths,
    containerRef,
    startResize,
    isResizing,
    activeHandleIndex,
    resetWidths,
  }
}
