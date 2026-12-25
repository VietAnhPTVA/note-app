import { useState } from 'react'
import { useWorkspace } from '../hooks/useWorkspace'
import { shiftDays } from '../lib/date'
import { countByLabel, getPeriods, getStreak, percent, type StatUnit } from '../lib/stats'
import type { DateKey, Task } from '../types'
import { LabelDot } from './LabelDot'
import { SegmentedField } from './SegmentedField'

const UNITS = [
  { value: 'week' as const, label: 'Tuần' },
  { value: 'month' as const, label: 'Tháng' },
]
const AMOUNT = { week: 8, month: 6 }
const CURRENT = { week: 'tuần này', month: 'tháng này' }

interface Props {
  today: DateKey
  tasks: Task[]
}

export function StatsView({ today, tasks }: Props) {
  const { labels } = useWorkspace()
  const [unit, setUnit] = useState<StatUnit>('week')
  const yearTasks = tasks.filter((task) => task.date > shiftDays(today, -365))
  const streak = getStreak(yearTasks, today)
  const periods = getPeriods(yearTasks, today, unit, AMOUNT[unit])
  const byLabel = countByLabel(yearTasks, periods[periods.length - 1], labels)
  const isEmpty = periods.every((period) => period.total === 0)

  const summaries = [
    { title: 'Tuần này', period: getPeriods(yearTasks, today, 'week', 1)[0] },
    { title: 'Tháng này', period: getPeriods(yearTasks, today, 'month', 1)[0] },
  ]

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Thống kê</h1>
          <p>Tính theo ngày của việc, đến hết hôm nay.</p>
        </div>
      </header>

      <section className="card overview stats-overview" aria-label="Tóm tắt">
        {summaries.map(({ title, period }) => (
          <div key={title}>
            <span>{title}</span>
            <strong>{period.total === 0 ? 'Chưa có việc' : `${percent(period)}%`}</strong>
            <small>
              Xong {period.done} trên {period.total} việc
            </small>
          </div>
        ))}
        <div>
          <span>Chuỗi hiện tại</span>
          <strong>{streak.current} ngày</strong>
          <small>Ngày xong hết việc, liên tiếp</small>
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
            <SegmentedField label="Xem theo" value={unit} options={UNITS} onChange={setUnit} />
          </div>
          {isEmpty ? (
            <p className="empty">Chưa có việc nào trong thời gian này</p>
          ) : (
            <ol className="bar-chart">
              {periods.map((period) => {
                const rate = percent(period)
                return (
                  <li key={period.start}>
                    <div className="bar-area">
                      <strong>{rate === null ? 'Trống' : `${rate}%`}</strong>
                      <span className="bar" style={{ height: `${rate ?? 0}%` }} />
                    </div>
                    <span>{period.label}</span>
                    <small>
                      {period.done}/{period.total}
                    </small>
                  </li>
                )
              })}
            </ol>
          )}
          <p className="hint">
            {unit === 'week' ? 'Nhãn là ngày thứ hai của mỗi tuần. ' : ''}
            Dòng dưới cùng là số việc đã xong trên tổng số việc.
          </p>
        </section>

        <section className="card" aria-labelledby="stats-label">
          <div className="card-head">
            <h2 id="stats-label">Theo nhãn, {CURRENT[unit]}</h2>
          </div>
          {byLabel.length === 0 ? (
            <p className="empty">Chưa có việc nào {CURRENT[unit]}</p>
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
  )
}
