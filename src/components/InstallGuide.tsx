import { useId } from 'react'
import { InstallSteps } from './InstallSteps'

/** Hướng dẫn thêm app vào màn hình chính, theo đúng máy và trình duyệt đang dùng. */
export function InstallGuide({ onClose }: { onClose: () => void }) {
  const titleId = useId()

  return (
    <dialog
      className="dialog reminder-dialog push-invite"
      aria-labelledby={titleId}
      ref={(element) => {
        if (!element || element.open) return
        element.showModal()
        // showModal tự focus nút ở cuối, màn thấp thì bị cuộn qua mất bước đầu.
        element.scrollTop = 0
      }}
      onClose={onClose}
    >
      <div className="stack">
        <h2 id={titleId}>Thêm BusyBamboo vào màn hình chính</h2>
        <InstallSteps lastStep="Mở BusyBamboo từ màn hình chính. App hỏi thì đăng nhập lại một lần." />
        <button className="button button-primary" onClick={onClose}>
          Đã hiểu
        </button>
      </div>
    </dialog>
  )
}
