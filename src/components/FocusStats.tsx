import { ListChecks } from 'lucide-react'
import type { FocusSession } from '../../shared/pomodoro'
import { formatMinutes } from '../lib/date'
import { describeTotal, findBest, groupByTitle, inPeriod, sumSessions } from '../lib/focus-stats'
import { getPeriods, type StatUnit } from '../lib/stats'
import type { DateKey, Task } from '../types'
import { BarChart } from './BarChart'

interface Props {
  today: DateKey
  tasks: Task[]
  sessions: FocusSession[]
  unit: StatUnit
  amount: number
  /** "tuần này" hoặc "tháng này". */
  current: string
}

/** Tab Tập trung của trang Thống kê. */
export function FocusStats({ today, tasks, sessions, unit, amount, current }: Props) {
  const rowsOf = (of: StatUnit, count: number) =>
    getPeriods([], today, of, count).map((period) => ({
      period,
      total: sumSessions(inPeriod(sessions, period)),
    }))
  const rows = rowsOf(unit, amount)
  const longest = Math.max(...rows.map(({ total }) => total.minutes))
  const byTitle = groupByTitle(inPeriod(sessions, rows[rows.length - 1].period), tasks)
  const best = findBest(rowsOf('week', 8))

  const summaries = [
    { title: 'Hôm nay', total: sumSessions(inPeriod(sessions, { start: today, end: today })) },
    { title: 'Tuần này', total: rowsOf('week', 1)[0].total },
    { title: 'Tháng này', total: rowsOf('month', 1)[0].total },
  ]

  return (
    <>
      <section className="card stats-overview" aria-label="Tóm tắt">
        {summaries.map(({ title, total }) => (
          <div key={title}>
            <span>{title}</span>
            <strong>{formatMinutes(total.minutes)}</strong>
            <small>{total.completed} phiên</small>
          </div>
        ))}
        <div>
          <span>Tuần nhiều nhất</span>
          <strong>{formatMinutes(best?.total.minutes ?? 0)}</strong>
          <small>{best?.period.label ?? 'Trong 8 tuần qua'}</small>
        </div>
      </section>

      <div className="stats-grid">
        <section className="card" aria-labelledby="focus-time">
          <div className="card-head">
            <h2 id="focus-time">Thời gian tập trung</h2>
          </div>
          {longest === 0 ? (
            <p className="empty empty-bamboo">
              Chưa có phiên tập trung nào. Mở trang Vườn tập trung và bấm Bắt đầu để có phiên đầu tiên.
            </p>
          ) : (
            <BarChart
              bars={rows.map(({ period, total }) => ({
                key: period.start,
                label: period.label,
                detail: `${total.completed} phiên`,
                value: total.minutes === 0 ? 'Trống' : formatMinutes(total.minutes),
                rate: (total.minutes / longest) * 100,
              }))}
            />
          )}
        </section>

        <section className="card" aria-labelledby="focus-titles">
          <div className="card-head">
            <h2 id="focus-titles">Tập trung vào việc nào, {current}</h2>
          </div>
          {byTitle.length === 0 ? (
            <p className="empty empty-icon">
              <ListChecks />
              Chưa có phiên nào {current}
            </p>
          ) : (
            <ul className="label-stats">
              {byTitle.slice(0, 8).map((row) => (
                <li key={row.title} title={describeTotal(row)}>
                  <span className="break-anywhere">{row.title}</span>
                  <span>{formatMinutes(row.minutes)}</span>
                  <progress
                    className="progress"
                    value={row.minutes}
                    max={byTitle[0].minutes}
                    aria-label={`Thời gian cho ${row.title}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
