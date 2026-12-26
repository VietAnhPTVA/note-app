import type { FocusSession } from '../../shared/pomodoro'
import { formatMinutes } from '../lib/date'
import { describeTotal, groupByTitle, sumSessions } from '../lib/focus-stats'
import type { DateKey, Task } from '../types'

interface Props {
  today: DateKey
  tasks: Task[]
  sessions: FocusSession[]
}

/** Hôm nay tập trung bao lâu, việc nào bao nhiêu phiên. */
export function FocusToday({ today, tasks, sessions }: Props) {
  const todaySessions = sessions.filter(({ date }) => date === today)
  const total = sumSessions(todaySessions)

  return (
    <section className="card focus-today" aria-labelledby="focus-today">
      <div className="card-head">
        <h2 id="focus-today">Hôm nay đã tập trung</h2>
        {total.completed > 0 && <p>{total.completed} phiên</p>}
      </div>
      {todaySessions.length === 0 ? (
        <p className="empty">Hôm nay chưa có phiên nào. Thời gian tập trung sẽ tự lưu vào đây.</p>
      ) : (
        <>
          <p className="focus-total">{formatMinutes(total.minutes)}</p>
          {total.partial > 0 && (
            <p className="focus-partial">Gồm {formatMinutes(total.partial)} của phiên bỏ dở</p>
          )}
          <ul>
            {groupByTitle(todaySessions, tasks).map((row) => (
              <li key={row.title}>
                <span className="break-anywhere">{row.title}</span>
                <small>
                  {describeTotal(row)}, {formatMinutes(row.minutes)}
                </small>
                {row.completed > 0 && (
                  <div aria-hidden="true">
                    {Array.from({ length: row.completed }, (_, index) => (
                      <i key={index} />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
