import { useId, type FormEvent, type ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
  submitLabel: string
  danger?: boolean
  /** Rộng hơn, cho form nhiều ô. */
  wide?: boolean
  pending: boolean
  error?: string
  onSubmit: () => void
  onClose: () => void
}

/** Hộp thoại một việc: nội dung, nút Hủy và nút chính. Chỉ render khi cần mở. */
export function Dialog({
  title,
  children,
  submitLabel,
  danger,
  wide,
  pending,
  error,
  onSubmit,
  onClose,
}: Props) {
  const titleId = useId()

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <dialog
      className={wide ? 'dialog dialog-wide' : 'dialog'}
      aria-labelledby={titleId}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onClose={onClose}
    >
      <form className="stack" onSubmit={handleSubmit}>
        <h2 id={titleId}>{title}</h2>
        {children}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>
            Hủy
          </button>
          <button
            className={danger ? 'button button-danger' : 'button button-primary'}
            disabled={pending}
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
