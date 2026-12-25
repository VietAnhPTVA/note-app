import { useRef, type CSSProperties, type TouchEvent } from 'react'
import { useZoom } from '../hooks/useZoom'
import { mimeType } from '../lib/preview'
import { BlobImage } from './BlobImage'
import { PreviewControls } from './PreviewControls'

const SWIPE_PX = 50
const DOUBLE_TAP_ZOOM = 2.5

interface Props {
  name: string
  content: Uint8Array<ArrayBuffer>
  position: number
  total: number
  onMove: (position: number) => void
  onError: (message: string) => void
}

export function ImagePreview({ name, content, position, total, onMove, onError }: Props) {
  const zoom = useZoom()
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const handleTouchStart = ({ touches }: TouchEvent) => {
    // Đang phóng to thì kéo một ngón là để xem chỗ khác, không phải chuyển ảnh.
    swipe.current =
      touches.length === 1 && !zoom.canZoomOut
        ? { x: touches[0].clientX, y: touches[0].clientY }
        : null
  }

  const handleTouchEnd = ({ changedTouches }: TouchEvent) => {
    if (!swipe.current) return
    const x = changedTouches[0].clientX - swipe.current.x
    const y = changedTouches[0].clientY - swipe.current.y
    swipe.current = null
    if (Math.abs(x) < SWIPE_PX || Math.abs(x) < Math.abs(y)) return
    const next = position + (x < 0 ? 1 : -1)
    if (next >= 1 && next <= total) onMove(next)
  }

  return (
    <>
      <div
        className="viewer-area"
        ref={zoom.areaRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={(event) => zoom.zoomTo(zoom.canZoomOut ? 1 : DOUBLE_TAP_ZOOM, event)}
      >
        <div
          className="viewer-image"
          ref={zoom.contentRef}
          style={{ '--zoom': zoom.zoom } as CSSProperties}
        >
          <BlobImage
            content={content}
            type={mimeType(name)}
            alt={name}
            draggable={false}
            onError={() => onError('Trình duyệt này không mở được ảnh. Bạn tải xuống để xem.')}
          />
        </div>
      </div>
      <PreviewControls unit="ảnh" position={position} total={total} onMove={onMove} zoom={zoom} />
    </>
  )
}
