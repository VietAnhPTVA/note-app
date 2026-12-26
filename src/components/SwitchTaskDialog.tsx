import type { Task } from '../types'
import { Dialog } from './Dialog'

interface Props {
  task: Task
  /** Tên việc của phiên đang chạy dở, null là phiên không chọn việc. */
  runningTitle: string | null
  onSwitch: () => void
  onClose: () => void
}

/** Hỏi trước khi dừng phiên tập trung đang chạy dở để làm việc khác. */
export function SwitchTaskDialog({ task, runningTitle, onSwitch, onClose }: Props) {
  return (
    <Dialog
      title="Đang tập trung dở"
      submitLabel="Dừng và chuyển việc"
      pending={false}
      onSubmit={onSwitch}
      onClose={onClose}
    >
      <p className="break-anywhere">
        {runningTitle
          ? `Đồng hồ đang tính giờ cho “${runningTitle}”.`
          : 'Đồng hồ đang tính giờ, chưa chọn việc nào.'}{' '}
        Dừng lại để làm “{task.title}”?
      </p>
      <p className="hint">Số phút đã làm vẫn được cộng, nhưng phiên bỏ dở không thành cây.</p>
    </Dialog>
  )
}
