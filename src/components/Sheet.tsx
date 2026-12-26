import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
  onClose: () => void
}

/** Bảng trượt từ mép dưới của điện thoại, vừa tầm ngón cái. Chỉ render khi cần mở. */
export function Sheet({ title, children, onClose }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    // Bàn phím ảo che phần dưới màn hình mà không thu nhỏ trang, nên tự nâng bảng lên.
    const viewport = window.visualViewport
    if (!viewport) return
    const lift = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop
      ref.current?.style.setProperty('--keyboard', `${Math.max(0, covered)}px`)
    }
    lift()
    viewport.addEventListener('resize', lift)
    viewport.addEventListener('scroll', lift)
    return () => {
      viewport.removeEventListener('resize', lift)
      viewport.removeEventListener('scroll', lift)
    }
  }, [])

  return (
    <dialog
      className="dialog sheet"
      aria-labelledby={titleId}
      ref={(element) => {
        ref.current = element
        if (element && !element.open) element.showModal()
      }}
      onClick={(event) => {
        // Chỉ vùng tối bên ngoài mới tính là bấm vào chính thẻ dialog, vì bảng không có padding.
        if (event.target === event.currentTarget) onClose()
      }}
      // React chuyển sự kiện close của hộp thoại bên trong lên đây, phải bỏ qua.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="sheet-body">
        <header>
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button" aria-label="Đóng" onClick={onClose}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
