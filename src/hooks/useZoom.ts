import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const MIN = 1
const MAX = 5
const STEP = 1.5

interface Point {
  clientX: number
  clientY: number
}

const distance = ([a, b]: TouchList) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const middle = ([a, b]: TouchList): Point => ({
  clientX: (a.clientX + b.clientX) / 2,
  clientY: (a.clientY + b.clientY) / 2,
})

/**
 * Phóng to bằng hai ngón, Ctrl + lăn chuột hoặc nút. Nội dung tự giãn theo `zoom` trong khung cuộn,
 * nên kéo để xem chỗ khác là cuộn thường của trình duyệt.
 */
export function useZoom() {
  const areaRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(MIN)
  const current = useRef(MIN)
  /** Điểm của nội dung (tính theo tỉ lệ) phải nằm yên dưới ngón tay sau khi phóng. */
  const anchor = useRef<(Point & { x: number; y: number }) | null>(null)

  const zoomTo = useCallback((value: number, point?: Point) => {
    const next = Math.min(MAX, Math.max(MIN, value))
    if (next === current.current) return
    const area = areaRef.current!.getBoundingClientRect()
    const content = contentRef.current!.getBoundingClientRect()
    const { clientX, clientY } = point ?? {
      clientX: area.left + area.width / 2,
      clientY: area.top + area.height / 2,
    }
    anchor.current = {
      clientX,
      clientY,
      x: (clientX - content.left) / content.width,
      y: (clientY - content.top) / content.height,
    }
    current.current = next
    setZoom(next)
  }, [])

  useLayoutEffect(() => {
    if (!anchor.current) return
    const { clientX, clientY, x, y } = anchor.current
    const content = contentRef.current!.getBoundingClientRect()
    areaRef.current!.scrollBy({
      left: content.left + x * content.width - clientX,
      top: content.top + y * content.height - clientY,
      behavior: 'instant',
    })
    anchor.current = null
  }, [zoom])

  useEffect(() => {
    const area = areaRef.current!
    let start = { distance: 1, zoom: MIN }
    const handleStart = ({ touches }: TouchEvent) => {
      if (touches.length === 2) start = { distance: distance(touches), zoom: current.current }
    }
    const handleMove = (event: TouchEvent) => {
      if (event.touches.length !== 2) return
      event.preventDefault()
      zoomTo((start.zoom * distance(event.touches)) / start.distance, middle(event.touches))
    }
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      zoomTo(current.current * Math.exp(-event.deltaY / 200), event)
    }
    // React gắn các sự kiện này ở dạng passive nên không chặn được trình duyệt phóng cả trang.
    area.addEventListener('touchstart', handleStart, { passive: true })
    area.addEventListener('touchmove', handleMove, { passive: false })
    area.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      area.removeEventListener('touchstart', handleStart)
      area.removeEventListener('touchmove', handleMove)
      area.removeEventListener('wheel', handleWheel)
    }
  }, [zoomTo])

  return {
    areaRef,
    contentRef,
    zoom,
    zoomTo,
    zoomIn: () => zoomTo(current.current * STEP),
    zoomOut: () => zoomTo(current.current / STEP),
    canZoomIn: zoom < MAX,
    canZoomOut: zoom > MIN,
  }
}

export type Zoom = ReturnType<typeof useZoom>
