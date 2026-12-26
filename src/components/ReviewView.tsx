import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { isOffline } from '../lib/connection'
import { shiftDays } from '../lib/date'
import { createId } from '../lib/id'
import { getReviewTasks, sortTasks } from '../lib/tasks'
import type { DateKey, Task, TaskInput } from '../types'
import { ReviewItem } from './ReviewItem'
import { TaskForm } from './TaskForm'

interface Props {
  today: DateKey
  /** Chưa tới giờ dọn dẹp, ví dụ sáng hôm sau mới bấm vào thông báo. Chỉ dọn dẹp công việc quá hạn. */
  isEarly: boolean
  /** Việc cá nhân, và việc nhóm giao cho mình để đếm cho ngày mai. */
  tasks: Task[]
  actions: TaskActions
  onAdd: (input: TaskInput, shownDate: DateKey) => void
  onOpenDay: (date: DateKey) => void
}

/** Dọn dẹp công việc: mỗi lần một việc chưa xong, bấm một nút là quyết định xong việc đó. */
export function ReviewView({ today, isEarly, tasks, actions, onAdd, onOpenDay }: Props) {
  // Quyết định nào cũng được lưu ngay, danh sách này chỉ để đếm và Hoàn tác.
  const [decided, setDecided] = useState<{ id: string; undo: () => void }[]>([])
  const tomorrow = shiftDays(today, 1)
  const nextDate = isEarly ? today : tomorrow
  const remaining = getReviewTasks(tasks, today, !isEarly).filter(
    (task) => !decided.some(({ id }) => id === task.id),
  )
  const total = decided.length + remaining.length
  const tomorrowTasks = sortTasks(tasks.filter((task) => !task.done && task.date === tomorrow))
  const current = remaining.at(0)

  const decide = (task: Task, run: () => void, undo: () => void) => {
    run()
    // Mất mạng thì chưa lưu được gì, giữ nguyên việc này trên màn hình.
    if (isOffline()) return
    setDecided([...decided, { id: task.id, undo }])
  }
  const change = (task: Task, to: Partial<Pick<Task, 'date' | 'steps'>>) =>
    decide(
      task,
      () => actions.moveTo([task], to),
      () => actions.moveTo([task], { date: task.date, steps: task.steps }),
    )
  const undoLast = () => {
    decided.at(-1)?.undo()
    if (isOffline()) return
    setDecided(decided.slice(0, -1))
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Dọn dẹp công việc</h1>
          <p aria-live="polite">
            {current
              ? `Việc ${decided.length + 1} trên ${total}`
              : total > 0
                ? `Đã quyết định xong ${total} việc`
                : isEarly
                  ? 'Không có việc nào quá hạn'
                  : 'Không còn việc nào chưa xong'}
          </p>
        </div>
      </header>
      {total > 0 && (
        <progress
          className="progress"
          value={decided.length}
          max={total}
          aria-label="Số việc đã quyết định"
        />
      )}
      <div className="columns columns-start">
        <div className="stack">
          {current ? (
            <ReviewItem
              key={current.id}
              task={current}
              today={today}
              nextDate={nextDate}
              focused={decided.length > 0}
              onMove={(date) => change(current, { date })}
              onDone={() =>
                decide(
                  current,
                  () => actions.setDone(current, true),
                  () => actions.setDone(current, false),
                )
              }
              onRemove={() =>
                decide(
                  current,
                  () => actions.remove(current),
                  () => actions.restore(current),
                )
              }
              onSplit={(title) =>
                change(current, {
                  date: nextDate,
                  steps: [{ id: createId(), title, done: false }, ...current.steps],
                })
              }
            />
          ) : (
            <section className="card stack" aria-label="Thêm việc cho ngày mai">
              <h2>Nhớ ra việc gì cho ngày mai thì ghi luôn</h2>
              <TaskForm date={tomorrow} today={today} onSubmit={(input) => onAdd(input, tomorrow)} />
            </section>
          )}
          {decided.length > 0 && (
            <button className="button review-undo" onClick={undoLast}>
              <Undo2 />
              Hoàn tác việc vừa rồi
            </button>
          )}
        </div>
        <section className="card review-tomorrow" aria-label="Việc ngày mai">
          <div className="card-head">
            <h2>
              {tomorrowTasks.length > 0
                ? `Ngày mai có ${tomorrowTasks.length} việc`
                : 'Ngày mai chưa có việc'}
            </h2>
            <button className="button" onClick={() => onOpenDay(tomorrow)}>
              Xem
            </button>
          </div>
          {tomorrowTasks.length > 0 ? (
            <ul className="review-list">
              {tomorrowTasks.map((task) => (
                <li key={task.id}>
                  <time>{task.time}</time>
                  <span>{task.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Việc bạn để sang ngày mai sẽ hiện ở đây</p>
          )}
        </section>
      </div>
    </div>
  )
}
