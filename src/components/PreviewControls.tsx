import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'
import type { Zoom } from '../hooks/useZoom'

interface Props {
  unit: 'ảnh' | 'trang'
  /** Tính từ 1. */
  position: number
  total: number
  onMove: (position: number) => void
  zoom: Zoom
}

/** Thanh dưới khung xem: chuyển ảnh hoặc trang, phóng to, thu nhỏ. */
export function PreviewControls({ unit, position, total, onMove, zoom }: Props) {
  return (
    <div className="viewer-controls">
      {total > 1 && (
        <>
          <button
            className="icon-button"
            disabled={position <= 1}
            onClick={() => onMove(position - 1)}
            aria-label={`${unit === 'ảnh' ? 'Ảnh' : 'Trang'} trước`}
          >
            <ChevronLeft />
          </button>
          <span aria-label={`${unit} ${position} trên ${total}`}>
            {position}/{total}
          </span>
          <button
            className="icon-button"
            disabled={position >= total}
            onClick={() => onMove(position + 1)}
            aria-label={`${unit === 'ảnh' ? 'Ảnh' : 'Trang'} sau`}
          >
            <ChevronRight />
          </button>
        </>
      )}
      <button
        className="icon-button"
        disabled={!zoom.canZoomOut}
        onClick={zoom.zoomOut}
        aria-label="Thu nhỏ"
      >
        <ZoomOut />
      </button>
      <span>{Math.round(zoom.zoom * 100)}%</span>
      <button
        className="icon-button"
        disabled={!zoom.canZoomIn}
        onClick={zoom.zoomIn}
        aria-label="Phóng to"
      >
        <ZoomIn />
      </button>
    </div>
  )
}
