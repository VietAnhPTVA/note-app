import { Check, Plus, Timer } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useOffline } from '../hooks/useOffline'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatMinutes, toTime } from '../lib/date'
import { canStart } from '../lib/tasks'
import type { DateKey, Task, TimeKey } from '../types'

const IDEAS: { title: string; time: TimeKey | null }[] = [
  { title: 'Tập thể dục 30 phút', time: '18:00' },
  { title: 'Gọi điện cho bố mẹ', time: '20:00' },
  { title: 'Dọn bàn làm việc', time: null },
]

const toMinutes = (time: TimeKey) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

interface Props {
  date: DateKey
  today: DateKey
  now: Date
  /** Việc nên làm tiếp, không có là đã xong hết hoặc ngày trống. */
  task?: Task
  /** Tổng số việc của ngày. */
  total: number
  onDone: (task: Task) => void
  /** Không có thì không hiện nút Làm ngay. */
  onStart?: (task: Task) => void
  onAdd: (title: string, time: TimeKey | null) => void
  /** Dòng việc bấm mở được, thay cho giờ và nút Đã xong ở điện thoại. */
  children?: ReactNode
}

/** Thẻ nổi bật nhất trang Ngày: việc cần làm ngay, hoặc gợi ý khi ngày còn trống. */
export function NextTask({
  date,
  today,
  now,
  task,
  total,
  onDone,
  onStart,
  onAdd,
  children,
}: Props) {
  const headingId = useId()
  const isWide = useMediaQuery('(min-width: 64rem)')
  const offline = useOffline()
  const { organization } = useWorkspace()
  const isToday = date === today
  const time = toTime(now)

  if (task) {
    const wait = isToday && task.time ? toMinutes(task.time) - toMinutes(time) : null
    const status = wait === null ? '' : wait >= 0 ? `còn ${formatMinutes(wait)}` : 'đã qua giờ'
    return (
      <section className="next-task" aria-labelledby={headingId}>
        <h2 id={headingId}>
          {[isToday ? 'Việc tiếp theo' : 'Việc đầu tiên', !isWide && status].filter(Boolean).join(', ')}
        </h2>
        {isWide ? (
          <>
            <p className="next-task-time">
              <strong>{task.time ?? (isToday ? 'Hôm nay' : 'Trong ngày')}</strong>
              <span>{task.time ? status : 'không đặt giờ'}</span>
            </p>
            <p className="next-task-title">{task.title}</p>
            <button
              className="button button-primary"
              aria-label={`Đã xong: ${task.title}`}
              onClick={() => onDone(task)}
            >
              <Check />
              Đã xong
            </button>
            {onStart && canStart(task, today) && (
              <button
                className="button"
                aria-label={`Làm ngay: ${task.title}`}
                onClick={() => onStart(task)}
              >
                <Timer />
                Làm ngay
              </button>
            )}
          </>
        ) : (
          children
        )}
      </section>
    )
  }

  if (total > 0) {
    return (
      <section className="next-task" aria-labelledby={headingId}>
        <h2 id={headingId}>Xong việc</h2>
        <p className="next-task-title">Đã xong cả {total} việc</p>
        {isToday && <p className="hint">Hôm nay xong hết việc rồi, nghỉ ngơi thôi!</p>}
      </section>
    )
  }

  // Gợi ý là việc cá nhân, nên không hiện ở nhóm. Ngày đã qua thì không còn gì để thêm.
  if (organization || offline || date < today) return null
  return (
    <section className="next-task" aria-labelledby={headingId}>
      <h2 id={headingId}>{isToday ? 'Bắt đầu với một việc nhỏ' : 'Thêm nhanh cho ngày này'}</h2>
      {IDEAS.map((idea) => {
        const ideaTime = isToday && idea.time && idea.time < time ? null : idea.time
        return (
          <button
            key={idea.title}
            className="next-task-idea"
            aria-label={`Thêm việc: ${idea.title}`}
            onClick={() => onAdd(idea.title, ideaTime)}
          >
            <Plus />
            {idea.title}
            {ideaTime && <time>{ideaTime}</time>}
          </button>
        )
      })}
    </section>
  )
}
