import { CalendarDays, CalendarRange, Flame, Tag, Trophy } from 'lucide-react'
import { useState } from 'react'
import type { FocusSession } from '../../shared/pomodoro'
import { useWorkspace } from '../hooks/useWorkspace'
import { shiftDays } from '../lib/date'
import { countByLabel, getPeriods, getStreak, percent, type Period, type StatUnit } from '../lib/stats'
import type { DateKey, Task } from '../types'
import { BarChart } from './BarChart'
import { FocusStats } from './FocusStats'
import { LabelDot } from './LabelDot'
import { SegmentedField } from './SegmentedField'
import { StatCards, type Stat } from './StatCards'

const UNITS = [
  { value: 'week' as const, label: 'Tuần' },
  { value: 'month' as const, label: 'Tháng' },
]
const TABS = [
  { value: 'tasks' as const, label: 'Công việc' },
  { value: 'focus' as const, label: 'Tập trung' },
]
const AMOUNT = { week: 8, month: 6 }
const CURRENT = { week: 'tuần này', month: 'tháng này' }

function describePeriod(period: Period): Pick<Stat, 'amounts' | 'detail' | 'share'> {
  const share = percent(period)
  return share === null
    ? { amounts: [{ value: '0', unit: 'việc' }], detail: 'Chưa có việc nào' }
    : { amounts: [{ value: `${share}%` }], detail: `Xong ${period.done}/${period.total} việc`, share }
}

interface Props {
  today: DateKey
  tasks: Task[]
  /** Null ở không gian nhóm, vì thời gian tập trung là của riêng từng người. */
  focus: { sessions: FocusSession[]; tasks: Task[] } | null
}

export function StatsView({ today, tasks, focus }: Props) {
  const { labels } = useWorkspace()
  const [unit, setUnit] = useState<StatUnit>('week')
  const [tab, setTab] = useState<'tasks' | 'focus'>('tasks')
  const yearTasks = tasks.filter((task) => task.date > shiftDays(today, -365))
  const streak = getStreak(yearTasks, today)
  const periods = getPeriods(yearTasks, today, unit, AMOUNT[unit])
  const byLabel = countByLabel(yearTasks, periods[periods.length - 1], labels)
  const isEmpty = periods.every((period) => period.total === 0)

  const shownFocus = tab === 'focus' ? focus : null

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Thống kê</h1>
          <p>
            {shownFocus
              ? 'Gồm cả số phút của phiên bỏ dở, đến hết hôm nay.'
              : 'Chỉ tính việc có ngày từ hôm nay trở về trước.'}
          </p>
        </div>
        <div className="stats-controls">
          {focus && <SegmentedField label="Thống kê về" value={tab} options={TABS} onChange={setTab} />}
          <SegmentedField label="Xem theo" value={unit} options={UNITS} onChange={setUnit} />
        </div>
      </header>

      {shownFocus ? (
        <FocusStats {...shownFocus} today={today} unit={unit} amount={AMOUNT[unit]} current={CURRENT[unit]} />
      ) : (
        <div className="stack">
          <StatCards
            id="stats-summary"
            title="Việc đã xong"
            stats={[
              {
                icon: CalendarDays,
                title: 'Tuần này',
                ...describePeriod(getPeriods(yearTasks, today, 'week', 1)[0]),
                featured: true,
              },
              {
                icon: CalendarRange,
                title: 'Tháng này',
                ...describePeriod(getPeriods(yearTasks, today, 'month', 1)[0]),
              },
              {
                icon: Flame,
                title: 'Chuỗi hiện tại',
                amounts: [{ value: String(streak.current), unit: 'ngày' }],
                detail: 'Số ngày liên tiếp xong hết việc',
              },
              {
                icon: Trophy,
                title: 'Chuỗi dài nhất',
                amounts: [{ value: String(streak.best), unit: 'ngày' }],
                detail: 'Trong 12 tháng qua',
              },
            ]}
          />

          <div className="stats-grid">
            <section className="card" aria-labelledby="stats-rate">
              <div className="card-head">
                <h2 id="stats-rate">Tỷ lệ hoàn thành</h2>
              </div>
              {isEmpty ? (
                <p className="empty empty-bamboo">Chưa có việc nào trong thời gian này</p>
              ) : (
                <BarChart
                  bars={periods.map((period) => {
                    const rate = percent(period)
                    return {
                      key: period.start,
                      label: period.label,
                      detail: `${period.done}/${period.total} việc`,
                      value: rate === null ? 'Trống' : `${rate}%`,
                      rate: rate ?? 0,
                    }
                  })}
                />
              )}
            </section>

            <section className="card" aria-labelledby="stats-label">
              <div className="card-head">
                <h2 id="stats-label">Theo nhãn, {CURRENT[unit]}</h2>
              </div>
              {byLabel.length === 0 ? (
                <p className="empty empty-icon">
                  <Tag />
                  Chưa có việc nào {CURRENT[unit]}
                </p>
              ) : (
                <ul className="label-stats">
                  {byLabel.map((row) => {
                    const name = row.label?.name ?? 'Không nhãn'
                    return (
                      <li key={row.label?.id ?? ''}>
                        <span>
                          {row.label && <LabelDot color={row.label.color} />}
                          {name}
                        </span>
                        <span>
                          {row.done}/{row.total}
                        </span>
                        <progress
                          className="progress"
                          value={row.done}
                          max={row.total}
                          aria-label={`${name} đã xong`}
                        />
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  )
}
