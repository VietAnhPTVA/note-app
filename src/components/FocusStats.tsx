import { CalendarDays, CalendarRange, ListChecks, Timer, Trophy } from 'lucide-react'
import type { FocusSession } from '../../shared/pomodoro'
import { formatMinutes, splitMinutes } from '../lib/date'
import { describeTotal, findBest, groupByTitle, inPeriod, sumSessions, type FocusTotal } from '../lib/focus-stats'
import { getPeriods, type StatUnit } from '../lib/stats'
import type { DateKey, Task } from '../types'
import { BarChart } from './BarChart'
import { StatCards, type Stat } from './StatCards'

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

  const describe = (total: FocusTotal): Pick<Stat, 'amounts' | 'detail'> => ({
    amounts: splitMinutes(total.minutes),
    detail: `${total.completed} phiên`,
  })

  return (
    <div className="stack">
      <StatCards
        id="focus-summary"
        title="Đã tập trung"
        stats={[
          {
            icon: Timer,
            title: 'Hôm nay',
            ...describe(sumSessions(inPeriod(sessions, { start: today, end: today }))),
            featured: true,
          },
          { icon: CalendarDays, title: 'Tuần này', ...describe(rowsOf('week', 1)[0].total) },
          { icon: CalendarRange, title: 'Tháng này', ...describe(rowsOf('month', 1)[0].total) },
          {
            icon: Trophy,
            title: 'Tuần nhiều nhất',
            amounts: splitMinutes(best?.total.minutes ?? 0),
            detail: best?.period.label ?? 'Trong 8 tuần qua',
          },
        ]}
      />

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
    </div>
  )
}
