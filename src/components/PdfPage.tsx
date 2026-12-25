import { useEffect, useRef, useState, type RefObject } from 'react'
import { useInView } from '../hooks/useInView'
import type { PDFDocumentProxy } from '../lib/pdf'

/** Safari trên iPhone không vẽ được canvas quá lớn, và mỗi điểm ảnh tốn 4 byte bộ nhớ. */
const MAX_CANVAS_PIXELS = 8_000_000
/** Đợi ngừng phóng rồi mới vẽ lại cho nét, trong lúc đó bản cũ giãn theo. */
const RENDER_DELAY_MS = 200

interface Props {
  document: PDFDocumentProxy
  number: number
  /** Cao chia rộng, dùng tạm tới khi biết cỡ thật của trang. */
  defaultRatio: number
  areaRef: RefObject<HTMLDivElement | null>
  zoom: number
}

/** Chỉ vẽ khi gần tới, cuộn qua xa thì bỏ hình để PDF dài không làm đầy bộ nhớ. */
export function PdfPage({ document, number, defaultRatio, areaRef, zoom }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, areaRef, '100% 0px')
  const [ratio, setRatio] = useState(defaultRatio)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const holder = ref.current!
    if (!inView) {
      holder.replaceChildren()
      return
    }
    let cancelled = false
    let stop = () => {}

    const render = async () => {
      const page = await document.getPage(number)
      if (cancelled) return
      const base = page.getViewport({ scale: 1 })
      setRatio(base.height / base.width)
      const wanted = (holder.clientWidth * window.devicePixelRatio) / base.width
      const largest = Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height))
      const viewport = page.getViewport({ scale: Math.min(wanted, largest) })
      const canvas = window.document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const task = page.render({ canvas, viewport })
      stop = () => task.cancel()
      await task.promise
      if (!cancelled) holder.replaceChildren(canvas)
    }

    const timer = setTimeout(
      () => render().catch(() => !cancelled && setFailed(true)),
      holder.hasChildNodes() ? RENDER_DELAY_MS : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
      stop()
    }
  }, [document, number, inView, zoom])

  return (
    <div className="pdf-page" style={{ aspectRatio: 1 / ratio }}>
      <div ref={ref} role="img" aria-label={`Trang ${number}`} />
      {failed && <p>Không hiện được trang {number}. Bạn tải file xuống để xem.</p>}
    </div>
  )
}
