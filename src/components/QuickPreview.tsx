import type { Repeat } from '../../shared/tasks'
import { formatRelativeShort } from '../lib/date'
import { REPEAT_NAMES } from '../lib/tasks'
import type { DateKey } from '../types'

interface Props {
  title: string
  date: DateKey
  time: string
  repeat: Repeat | ''
  today: DateKey
  /** Người dùng chọn giữ nguyên câu làm tên việc. */
  keepsSentence: boolean
  onToggle: () => void
}

/** Cho thấy app hiểu câu đang gõ thế nào, trước khi thêm việc. */
export function QuickPreview({ title, date, time, repeat, today, keepsSentence, onToggle }: Props) {
  if (keepsSentence) {
    return (
      <div className="quick-preview quick-preview-off">
        <span>Tên việc giữ nguyên cả câu</span>
        <button type="button" className="text-button" onClick={onToggle}>
          Tách ngày giờ
        </button>
      </div>
    )
  }
  const day = formatRelativeShort(date, today)
  return (
    <div className="quick-preview">
      <div aria-live="polite">
        <span>Sẽ thêm</span>
        <strong>{title}</strong>
        <ul>
          <li>{repeat ? `Bắt đầu ${day.toLowerCase()}` : day}</li>
          {time && <li>{time}</li>}
          {repeat && <li>{REPEAT_NAMES[repeat]}</li>}
        </ul>
      </div>
      <button type="button" className="text-button" onClick={onToggle}>
        Giữ nguyên câu
      </button>
    </div>
  )
}
