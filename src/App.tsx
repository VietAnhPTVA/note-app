import {
  Bell,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  ListTodo,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { DayView } from './components/DayView'
import { MonthView } from './components/MonthView'
import { ReminderSettings } from './components/ReminderSettings'
import { YearView } from './components/YearView'
import { useNow } from './hooks/useNow'
import { useReminderAlert } from './hooks/useReminderAlert'
import { useReminderSlots } from './hooks/useReminderSlots'
import { useTasks } from './hooks/useTasks'
import { toKey } from './lib/date'
import type { DateKey, Task, View } from './types'

const TABS: { view: View; label: string; icon: LucideIcon }[] = [
  { view: 'day', label: 'Ngày', icon: ListTodo },
  { view: 'month', label: 'Tháng', icon: CalendarDays },
  { view: 'year', label: 'Năm', icon: CalendarRange },
  { view: 'reminders', label: 'Nhắc việc', icon: Bell },
]

const UNDO_MS = 6000

export default function App() {
  const now = useNow()
  const today = toKey(now)
  const [view, setView] = useState<View>('day')
  // null nghĩa là đang theo dõi hôm nay, nên qua nửa đêm màn hình tự sang ngày mới.
  const [pickedDate, setPickedDate] = useState<DateKey | null>(null)
  const [removed, setRemoved] = useState<Task | null>(null)
  const { tasks, actions } = useTasks()
  const reminders = useReminderSlots()

  const date = pickedDate ?? today
  const pickDate = (next: DateKey) => setPickedDate(next === today ? null : next)
  const open = (nextView: View, nextDate: DateKey) => {
    pickDate(nextDate)
    setView(nextView)
  }

  const openToday = () => open('day', today)
  const { alert, dismiss } = useReminderAlert(reminders.slots, tasks, openToday)

  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [removed])

  const removeTask = (task: Task) => {
    actions.remove(task.id)
    setRemoved(task)
  }

  return (
    <div className="app">
      <div className="sidebar">
        <p className="brand">
          <img src="/favicon.svg" alt="" />
          Note
        </p>
        <nav aria-label="Chế độ xem">
          {TABS.map((tab) => (
            <button
              key={tab.view}
              aria-current={view === tab.view ? 'page' : undefined}
              onClick={() => setView(tab.view)}
            >
              <tab.icon />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <main>
        {alert && (
          <div className="reminder-banner" role="alert">
            <Bell />
            <div>
              <strong>{alert.title}</strong>
              <p>{alert.body}</p>
            </div>
            <button
              className="button"
              onClick={() => {
                openToday()
                dismiss()
              }}
            >
              Xem việc
            </button>
            <button className="icon-button" onClick={dismiss} aria-label="Đóng nhắc việc">
              <X />
            </button>
          </div>
        )}

        {view === 'day' && (
          <DayView
            date={date}
            today={today}
            tasks={tasks}
            actions={actions}
            onDateChange={pickDate}
            onRemove={removeTask}
          />
        )}
        {view === 'month' && (
          <MonthView
            date={date}
            today={today}
            tasks={tasks}
            onDateChange={pickDate}
            actions={actions}
            onOpenDay={(next) => open('day', next)}
            onRemove={removeTask}
          />
        )}
        {view === 'year' && (
          <YearView
            date={date}
            today={today}
            tasks={tasks}
            onDateChange={pickDate}
            onOpenMonth={(next) => open('month', next)}
          />
        )}
        {view === 'reminders' && (
          <ReminderSettings slots={reminders.slots} actions={reminders.actions} />
        )}
      </main>

      <div aria-live="polite">
        {removed && (
          <div className="toast" key={removed.id}>
            <CircleCheck />
            <span>
              Đã xóa “{removed.title.length > 30 ? `${removed.title.slice(0, 30)}…` : removed.title}
              ”
            </span>
            <button
              onClick={() => {
                actions.restore(removed)
                setRemoved(null)
              }}
            >
              Hoàn tác
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
