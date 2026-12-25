import { useEffect, useEffectEvent, useState, type CSSProperties } from 'react'
import { useZoom } from '../hooks/useZoom'
import type { PDFDocumentProxy } from '../lib/pdf'
import { PdfPage } from './PdfPage'
import { PreviewControls } from './PreviewControls'

interface Props {
  content: Uint8Array<ArrayBuffer>
  onError: (message: string) => void
}

export function PdfPreview({ content, onError }: Props) {
  const zoom = useZoom()
  const { areaRef, contentRef } = zoom
  const [opened, setOpened] = useState<{ document: PDFDocumentProxy; ratio: number } | null>(null)
  const [current, setCurrent] = useState(1)
  const reportError = useEffectEvent(onError)

  useEffect(() => {
    let cancelled = false
    let close = () => {}
    const open = async () => {
      const { openPdf, isPasswordError } = await import('../lib/pdf')
      if (cancelled) return
      const task = openPdf(content)
      close = () => void task.destroy()
      try {
        const document = await task.promise
        const { width, height } = (await document.getPage(1)).getViewport({ scale: 1 })
        if (!cancelled) setOpened({ document, ratio: height / width })
      } catch (error) {
        if (cancelled) return
        reportError(
          isPasswordError(error)
            ? 'PDF này có mật khẩu. Bạn tải xuống rồi mở bằng ứng dụng đọc PDF.'
            : 'Không đọc được PDF này, có thể file bị hỏng. Bạn thử tải xuống để mở.',
        )
      }
    }
    open().catch(() => {
      if (!cancelled) reportError('Chưa tải được trình đọc PDF. Bạn tải lại trang rồi thử lại.')
    })
    return () => {
      cancelled = true
      close()
    }
  }, [content])

  /** Trang đang xem là trang nằm ngang giữa khung. */
  const handleScroll = () => {
    const area = areaRef.current!.getBoundingClientRect()
    const center = area.top + area.height / 2
    const pages = Array.from(contentRef.current!.children)
    const index = pages.findIndex((page) => page.getBoundingClientRect().bottom >= center)
    setCurrent(index < 0 ? pages.length : index + 1)
  }

  const total = opened?.document.numPages ?? 0
  return (
    <>
      <div className="viewer-area" ref={areaRef} onScroll={handleScroll} tabIndex={0}>
        <div
          className="pdf-pages"
          ref={contentRef}
          style={{ '--zoom': zoom.zoom } as CSSProperties}
        >
          {opened &&
            Array.from({ length: total }, (_, index) => (
              <PdfPage
                key={index}
                document={opened.document}
                number={index + 1}
                defaultRatio={opened.ratio}
                areaRef={areaRef}
                zoom={zoom.zoom}
              />
            ))}
        </div>
        {!opened && <p className="screen-message">Đang mở PDF…</p>}
      </div>
      {opened && (
        <PreviewControls
          unit="trang"
          position={current}
          total={total}
          onMove={(page) => contentRef.current!.children[page - 1].scrollIntoView()}
          zoom={zoom}
        />
      )}
    </>
  )
}
