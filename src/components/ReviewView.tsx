import { Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { isOffline } from '../lib/connection'
import { shiftDays } from '../lib/date'
import { createId } from '../lib/id'
import { isOccurrence } from '../lib/repeat'
import { getReviewTasks, sortTasks } from '../lib/tasks'
import type { DateKey, Task, TaskInput } from '../types'
import { ReviewDateDialog } from './ReviewDateDialog'
import { ReviewList } from './ReviewList'
import { ReviewSplitDialog } from './ReviewSplitDialog'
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

interface Decision {
  ids: string[]
  undo: () => void
}

/** Dọn dẹp công việc: tick những việc chưa xong, bấm một nút là quyết định xong các việc đó. */
export function ReviewView({ today, isEarly, tasks, actions, onAdd, onOpenDay }: Props) {
  // Quyết định nào cũng được lưu ngay, danh sách này chỉ để đếm và Hoàn tác.
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [splitting, setSplitting] = useState<Task | null>(null)
  const [pickingDate, setPickingDate] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const tomorrow = shiftDays(today, 1)
  const nextDate = isEarly ? today : tomorrow
  const decidedIds = decisions.flatMap(({ ids }) => ids)
  const remaining = getReviewTasks(tasks, today, !isEarly).filter(({ id }) => !decidedIds.includes(id))
  // Chỉ còn một việc thì khỏi phải tick.
  const [selectedIds, setSelectedIds] = useState(() =>
    remaining.length === 1 ? remaining.map(({ id }) => id) : [],
  )
  const selected = remaining.filter(({ id }) => selectedIds.includes(id))
  const total = decidedIds.length + remaining.length
  const tomorrowTasks = sortTasks(tasks.filter((task) => !task.done && task.date === tomorrow))
  const lastCount = decisions.at(-1)?.ids.length ?? 0

  // Việc hằng ngày thì mai đã có lần mới, dời sang mai sẽ thành hai việc giống nhau.
  const daily = selected.filter((task) => task.repeat === 'daily')
  const isAllDaily = daily.length > 0 && daily.length === selected.length

  const select = (targets: Task[]) => setSelectedIds(targets.map(({ id }) => id))
  const decide = (targets: Task[], run: () => void, undo: () => void) => {
    setSplitting(null)
    setPickingDate(false)
    run()
    // Mất mạng thì chưa lưu được gì, giữ nguyên các việc này trên màn hình.
    if (isOffline()) return
    const ids = targets.map(({ id }) => id)
    setDecisions([...decisions, { ids, undo }])
    setSelectedIds(selectedIds.filter((id) => !ids.includes(id)))
    headingRef.current?.focus()
  }
  const undoLast = () => {
    const last = decisions.at(-1)
    if (!last) return
    last.undo()
    if (isOffline()) return
    setDecisions(decisions.slice(0, -1))
    setSelectedIds(last.ids)
  }

  const moveBack = (task: Task) => actions.moveTo([task], { date: task.date })
  const moveToNextDate = () => {
    const movable = selected.filter((task) => !daily.includes(task))
    decide(
      selected,
      () => {
        if (movable.length > 0) actions.moveTo(movable, { date: nextDate })
        daily.forEach(actions.remove)
      },
      () => {
        movable.forEach(moveBack)
        daily.forEach(actions.restore)
      },
    )
  }
  const moveTo = (date: DateKey) =>
    decide(
      selected,
      () => actions.moveTo(selected, { date }),
      () => selected.forEach(moveBack),
    )
  const finish = () =>
    decide(
      selected,
      () => selected.forEach((task) => actions.setDone(task, true)),
      () => selected.forEach((task) => actions.setDone(task, false)),
    )
  const remove = () =>
    decide(
      selected,
      () => selected.forEach(actions.remove),
      () => selected.forEach(actions.restore),
    )
  const split = (task: Task, title: string) =>
    decide(
      [task],
      () =>
        actions.moveTo([task], {
          date: nextDate,
          steps: [{ id: createId(), title, done: false }, ...task.steps],
        }),
      () => actions.moveTo([task], { date: task.date, steps: task.steps }),
    )

  const nextLabel = isAllDaily
    ? selected.every((task) => task.date === today)
      ? 'Bỏ qua hôm nay'
      : 'Bỏ qua lần này'
    : isEarly
      ? 'Làm hôm nay'
      : 'Ngày mai xử lý'
  const [first] = selected
  const removeLabel =
    selected.length > 1
      ? `Xóa ${selected.length} việc`
      : !first
        ? 'Xóa việc'
        : isOccurrence(first)
          ? 'Xóa lần này'
          : 'Xóa việc này'

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Dọn dẹp công việc</h1>
          <p aria-live="polite">
            {remaining.length > 0
              ? decidedIds.length > 0
                ? `Đã quyết định ${decidedIds.length} trên ${total} việc`
                : `Còn ${total} việc chưa xong`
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
          value={decidedIds.length}
          max={total}
          aria-label="Số việc đã quyết định"
        />
      )}
      <div className="columns columns-start">
        <div className="stack">
          {remaining.length > 0 ? (
            <>
              <ReviewList
                tasks={remaining}
                selected={selected}
                today={today}
                headingRef={headingRef}
                onSelect={select}
                onSplit={setSplitting}
              />
              <div className="review-actions" role="group" aria-label="Xử lý việc đã chọn">
                <p aria-live="polite">
                  {selected.length > 0 ? `Đã chọn ${selected.length} việc` : 'Chưa chọn việc nào'}
                  {daily.length > 0 &&
                    !isAllDaily &&
                    `. Việc hằng ngày thì bỏ qua lần này, vì ${isEarly ? 'hôm nay' : 'ngày mai'} đã có sẵn.`}
                </p>
                <button
                  className="button button-primary"
                  disabled={!first}
                  onClick={moveToNextDate}
                >
                  {nextLabel}
                </button>
                <button className="button" disabled={!first} onClick={finish}>
                  Đã xong
                </button>
                <button className="button" disabled={!first} onClick={() => setPickingDate(true)}>
                  Chọn ngày khác
                </button>
                {!isAllDaily && (
                  <button
                    className="button button-danger-text"
                    disabled={!first}
                    onClick={remove}
                  >
                    {removeLabel}
                  </button>
                )}
              </div>
            </>
          ) : (
            <section className="card stack" aria-label="Thêm việc cho ngày mai">
              <h2>Nhớ ra việc gì cho ngày mai thì ghi luôn</h2>
              <TaskForm date={tomorrow} today={today} onSubmit={(input) => onAdd(input, tomorrow)} />
            </section>
          )}
          {lastCount > 0 && (
            <button className="button review-undo" onClick={undoLast}>
              <Undo2 />
              {lastCount > 1 ? `Hoàn tác ${lastCount} việc vừa rồi` : 'Hoàn tác việc vừa rồi'}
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
      {pickingDate && (
        <ReviewDateDialog
          count={selected.length}
          today={today}
          initialDate={nextDate}
          onMove={moveTo}
          onClose={() => setPickingDate(false)}
        />
      )}
      {splitting && (
        <ReviewSplitDialog
          task={splitting}
          isForToday={isEarly}
          onSplit={(step) => split(splitting, step)}
          onClose={() => setSplitting(null)}
        />
      )}
    </div>
  )
}
