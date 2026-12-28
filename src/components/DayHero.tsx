import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLunar } from '../hooks/useLunar'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatFullDay, fromKey, getWeek, shiftDays, weekdayName, weekdayShort } from '../lib/date'
import { formatLunarDate, toLunar } from '../lib/lunar'
import { getCallName } from '../lib/name'
import type { DateKey, Task } from '../types'
import { Bamboo } from './Bamboo'

const greet = (hour: number) =>
  hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'

interface Props {
  date: DateKey
  today: DateKey
  now: Date
  tasks: Task[]
  /** Số buổi học của ngày đang xem, không gồm buổi được nghỉ. */
  lessonCount: number
  /** Chiều cao tối đa của cây hôm nay và cây các ngày khác. */
  heights: { today: number; other: number }
  onDateChange: (date: DateKey) => void
  /** Thẻ việc tiếp theo, ở màn rộng. */
  children?: ReactNode
}

/** Đầu trang Ngày: còn bao nhiêu việc, và vườn tre bảy ngày trong tuần, mỗi việc xong là một đốt. */
export function DayHero({
  date,
  today,
  now,
  tasks,
  lessonCount,
  heights,
  onDateChange,
  children,
}: Props) {
  const { user } = useWorkspace()
  const showLunar = useLunar()
  const tomorrow = shiftDays(today, 1)
  const week = getWeek(date).map((day) => {
    const dayTasks = tasks.filter((task) => task.date === day)
    return { day, total: dayTasks.length, done: dayTasks.filter((task) => task.done).length }
  })
  const { total, done } = week.find(({ day }) => day === date) ?? { total: 0, done: 0 }
  const allDone = total > 0 && done === total
  const title =
    total > done
      ? `Còn ${total - done} việc`
      : allDone
        ? 'Đã hoàn thành việc trong ngày'
        : date === today && tasks.length === 0
          ? 'Trồng cây tre đầu tiên'
          : 'Chưa có việc nào'
  const progress = [
    total > 0 && `Xong ${done}/${total} việc`,
    lessonCount > 0 && `${lessonCount} buổi học`,
  ].filter(Boolean)

  return (
    <div className="hero">
      <section className="hero-inner" aria-label="Tổng quan">
        <div className="hero-sun" />
        <svg className="hero-hills" viewBox="0 0 1000 190" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 70Q220 -10 480 60T1000 30V190H0z" />
          <path d="M0 128Q300 100 560 122T1000 112V190H0z" />
        </svg>

        <div className="hero-text">
          <p className="hero-greeting">
            {greet(now.getHours())} {getCallName(user.name)}
          </p>
          <h1 className={allDone ? 'hero-done' : undefined}>{title}</h1>
          <p>
            {formatFullDay(date)}
            {showLunar && (
              <>
                {' '}
                <span className="hero-lunar">({formatLunarDate(toLunar(date))} âm lịch)</span>
              </>
            )}
          </p>
          <p>
            {progress.length > 0
              ? progress.join(', ')
              : date === today && 'Xong một việc, tre mọc thêm một đốt'}
          </p>
        </div>
        <div className="hero-nav">
          <button aria-pressed={date === today} onClick={() => onDateChange(today)}>
            Hôm nay
          </button>
          <button aria-pressed={date === tomorrow} onClick={() => onDateChange(tomorrow)}>
            Ngày mai
          </button>
          <button aria-label="Ngày trước" onClick={() => onDateChange(shiftDays(date, -1))}>
            <ChevronLeft />
          </button>
          <button aria-label="Ngày sau" onClick={() => onDateChange(shiftDays(date, 1))}>
            <ChevronRight />
          </button>
        </div>

        <div className="garden" role="group" aria-label="Các ngày trong tuần">
          {week.map(({ day, total, done }) => {
            const weekday = fromKey(day).getDay()
            const number = Number(day.slice(8))
            return (
              <button
                key={day}
                aria-pressed={day === date}
                title={total > 0 ? `Xong ${done}/${total} việc` : 'Chưa có việc nào'}
                aria-label={`${weekdayName(weekday)} ${number}, ${
                  total > 0 ? `xong ${done} trên ${total} việc` : 'chưa có việc nào'
                }`}
                onClick={() => onDateChange(day)}
              >
                <Bamboo
                  total={total}
                  done={done}
                  today={day === today}
                  maxHeight={day === today ? heights.today : heights.other}
                />
                <span>
                  {weekdayShort(weekday)}
                  <br />
                  {number}
                </span>
              </button>
            )
          })}
        </div>
        {children}
      </section>
    </div>
  )
}
