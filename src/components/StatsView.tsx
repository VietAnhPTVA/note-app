import { Tag } from 'lucide-react'
import { useState } from 'react'
import type { FocusSession } from '../../shared/pomodoro'
import { useWorkspace } from '../hooks/useWorkspace'
import { shiftDays } from '../lib/date'
import { countByLabel, getPeriods, getStreak, percent, type StatUnit } from '../lib/stats'
import type { DateKey, Task } from '../types'
import { BarChart } from './BarChart'
import { FocusStats } from './FocusStats'
import { LabelDot } from './LabelDot'
import { SegmentedField } from './SegmentedField'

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

  const summaries = [
    { title: 'Tuần này', period: getPeriods(yearTasks, today, 'week', 1)[0] },
    { title: 'Tháng này', period: getPeriods(yearTasks, today, 'month', 1)[0] },
  ]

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
        <>
          <section className="card stats-overview" aria-label="Tóm tắt">
            {summaries.map(({ title, period }) => (
              <div key={title}>
                <span>{title}</span>
                <strong>{period.total === 0 ? 'Chưa có việc' : `${percent(period)}%`}</strong>
                {period.total > 0 && (
                  <small>
                    Xong {period.done} trên {period.total} việc
                  </small>
                )}
              </div>
            ))}
            <div>
              <span>Chuỗi hiện tại</span>
              <strong>{streak.current} ngày</strong>
              <small>Số ngày liên tiếp xong hết việc</small>
            </div>
            <div>
              <span>Chuỗi dài nhất</span>
              <strong>{streak.best} ngày</strong>
              <small>Trong 12 tháng qua</small>
            </div>
          </section>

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
        </>
      )}
    </>
  )
}
