import type { Reminder } from '../lib/reminders'

interface Props {
  alert: Reminder
  onDone: (taskId: string) => void
  /** Mở bảng chọn thời gian nhắc lại, trong đó có cả Ngày mai xử lý. */
  onSnooze: (taskId: string) => void
  onOpen: () => void
}

/** Nút trong khung nhắc đầu trang. Nhắc nhiều việc cùng lúc thì chỉ mở ra xem. */
export function ReminderButtons({ alert: { kind, taskId }, onDone, onSnooze, onOpen }: Props) {
  return (
    <div className="reminder-buttons">
      {taskId ? (
        <>
          <button className="button" onClick={() => onDone(taskId)}>
            Đã xong
          </button>
          <button className="button" onClick={() => onSnooze(taskId)}>
            Hoãn
          </button>
        </>
      ) : (
        <button className="button" onClick={onOpen}>
          {kind === 'review' ? 'Dọn dẹp công việc' : 'Xem việc'}
        </button>
      )}
    </div>
  )
}
