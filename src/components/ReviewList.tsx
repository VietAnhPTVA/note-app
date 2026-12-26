import { useId, type RefObject } from 'react'
import { MAX_STEPS } from '../../shared/tasks'
import { formatDay } from '../lib/date'
import { getRepeatName } from '../lib/tasks'
import type { DateKey, Task } from '../types'

/** Dời từ chừng này lần thì hỏi lại việc còn cần làm không. */
const OFTEN_POSTPONED = 3

interface Props {
  tasks: Task[]
  selected: Task[]
  today: DateKey
  /** Nhận con trỏ sau mỗi lần quyết định, vì nút vừa bấm bị khóa lại. */
  headingRef: RefObject<HTMLHeadingElement | null>
  onSelect: (tasks: Task[]) => void
  onSplit: (task: Task) => void
}

/** Các việc chưa xong, tick một hay nhiều việc để dọn dẹp cùng lúc. */
export function ReviewList({ tasks, selected, today, headingRef, onSelect, onSplit }: Props) {
  const id = useId()
  const allSelected = selected.length === tasks.length

  return (
    <section className="card review-tasks" aria-labelledby={id}>
      <div className="card-head">
        <h2 id={id} ref={headingRef} tabIndex={-1}>
          Chọn việc cần dọn
        </h2>
        {tasks.length > 1 && (
          <label className="check-row">
            Chọn tất cả
            <input
              type="checkbox"
              className="checkbox"
              checked={allSelected}
              onChange={() => onSelect(allSelected ? [] : tasks)}
            />
          </label>
        )}
      </div>
      <ul>
        {tasks.map((task) => {
          const { title, date, time, repeat, postponedCount } = task
          const day = date < today ? `Quá hạn từ ${formatDay(date).toLowerCase()}` : 'Hôm nay'
          const details = [day, time ?? 'không đặt giờ', repeat && getRepeatName(repeat).toLowerCase()]
          const isSelected = selected.includes(task)
          const isStuck = postponedCount >= OFTEN_POSTPONED && repeat !== 'daily'

          return (
            <li key={task.id}>
              <label>
                <input
                  type="checkbox"
                  className="checkbox"
                  aria-label={title}
                  aria-describedby={`${id}-${task.id}`}
                  checked={isSelected}
                  onChange={() =>
                    onSelect(isSelected ? selected.filter((item) => item !== task) : [...selected, task])
                  }
                />
                <span>
                  {title}
                  <small id={`${id}-${task.id}`}>{details.filter(Boolean).join(', ')}</small>
                </span>
              </label>
              {isStuck && (
                <div className="review-warning">
                  <p>Đã dời {postponedCount} lần. Việc này còn cần làm không?</p>
                  {task.steps.length < MAX_STEPS && (
                    <button className="button" onClick={() => onSplit(task)}>
                      Chia nhỏ, làm bước đầu
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
