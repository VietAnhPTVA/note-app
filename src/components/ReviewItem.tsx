import { useId, useState, type FormEvent } from 'react'
import { MAX_STEPS } from '../../shared/tasks'
import { formatDay } from '../lib/date'
import { isOccurrence } from '../lib/repeat'
import type { DateKey, Task } from '../types'
import { DatePanel } from './DatePanel'

/** Dời từ chừng này lần thì hỏi lại việc còn cần làm không. */
const OFTEN_POSTPONED = 3

interface Props {
  task: Task
  today: DateKey
  /** Ngày để làm tiếp: buổi tối là ngày mai, còn sớm thì là hôm nay. */
  nextDate: DateKey
  /** Đưa con trỏ vào tên việc, để trình đọc màn hình đọc việc mới sau mỗi lần quyết định. */
  focused: boolean
  onMove: (date: DateKey) => void
  onDone: () => void
  onRemove: () => void
  /** Thêm bước đầu vào checklist và chuyển việc sang `nextDate`. */
  onSplit: (step: string) => void
}

export function ReviewItem({
  task,
  today,
  nextDate,
  focused,
  onMove,
  onDone,
  onRemove,
  onSplit,
}: Props) {
  const stepId = useId()
  const [asking, setAsking] = useState<'date' | 'step' | null>(null)
  const [step, setStep] = useState('')
  const { title, date, time, postponedCount } = task
  const day = date < today ? `Quá hạn từ ${formatDay(date).toLowerCase()}` : 'Hôm nay'
  // Việc hằng ngày thì mai đã có lần mới, dời sang mai sẽ thành hai việc giống nhau.
  const isDaily = task.repeat === 'daily'
  const isStuck = postponedCount >= OFTEN_POSTPONED && !isDaily
  const canSplit = isStuck && task.steps.length < MAX_STEPS

  const submitStep = (event: FormEvent) => {
    event.preventDefault()
    if (step.trim()) onSplit(step.trim())
  }

  const moveButton = (
    <button
      className={canSplit ? 'button' : 'button button-primary review-main'}
      onClick={() => onMove(nextDate)}
    >
      {nextDate === today ? 'Làm hôm nay' : 'Ngày mai xử lý'}
    </button>
  )
  const dateButton = (
    <button
      className="button"
      aria-expanded={asking === 'date'}
      onClick={() => setAsking(asking === 'date' ? null : 'date')}
    >
      Chọn ngày khác
    </button>
  )

  return (
    <div className="stack">
      <article className="card review-task" aria-label={title}>
        <h2
          tabIndex={-1}
          ref={(heading) => {
            if (heading && focused && !heading.dataset.ready) heading.focus()
            if (heading) heading.dataset.ready = 'true'
          }}
        >
          {title}
        </h2>
        <p>{[day, time ?? 'không đặt giờ'].join(', ')}</p>
        {isStuck && (
          <p className="review-warning">
            Đã dời {postponedCount} lần. Việc này còn cần làm không?
          </p>
        )}
        {asking === 'date' && (
          <DatePanel selected={date < today ? today : date} today={today} onSelect={onMove} />
        )}
        {asking === 'step' && (
          <form className="form-field" onSubmit={submitStep}>
            <label htmlFor={stepId}>Bước đầu tiên, làm được trong vài phút</label>
            <input
              id={stepId}
              className="input"
              value={step}
              onChange={(event) => setStep(event.target.value)}
              placeholder="Ví dụ: Viết ba gạch đầu dòng"
              maxLength={200}
              autoFocus
              required
            />
            <button className="button button-primary">
              Thêm vào checklist{nextDate === today ? ' và làm hôm nay' : ', ngày mai xử lý'}
            </button>
          </form>
        )}
      </article>
      <div className="review-actions">
        {isDaily ? (
          <button className="button button-primary review-main" onClick={onRemove}>
            {date === today ? 'Bỏ qua hôm nay' : 'Bỏ qua lần này'}
          </button>
        ) : canSplit ? (
          <button
            className={asking === 'step' ? 'button review-main' : 'button button-primary review-main'}
            aria-expanded={asking === 'step'}
            onClick={() => setAsking(asking === 'step' ? null : 'step')}
          >
            Chia nhỏ, làm bước đầu
          </button>
        ) : (
          moveButton
        )}
        <button className="button" onClick={onDone}>
          Đã xong
        </button>
        {dateButton}
        {canSplit && moveButton}
        {!isDaily && (
          <button className="button button-danger-text" onClick={onRemove}>
            {isOccurrence(task) ? 'Xóa lần này' : 'Xóa việc này'}
          </button>
        )}
      </div>
    </div>
  )
}
