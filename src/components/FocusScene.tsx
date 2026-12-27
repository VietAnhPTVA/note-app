import type { ReactNode } from 'react'
import type { FocusSession } from '../../shared/pomodoro'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePomodoro } from '../hooks/usePomodoro'
import { formatMinutes } from '../lib/date'
import { createTitleFinder, NO_TASK } from '../lib/focus-stats'
import { formatLeft, getLength, isFreshPhase } from '../lib/pomodoro'
import type { DateKey, Task } from '../types'
import { FocusTree } from './FocusTree'
import { GardenGuide } from './GardenGuide'

interface Props {
  today: DateKey
  tasks: Task[]
  /** Việc đang chọn. */
  task: Task | undefined
  sessions: FocusSession[]
  /** Ô chọn việc, thay cho tên việc khi danh sách việc không nằm bên cạnh. */
  taskPicker?: ReactNode
}

/** Cảnh tre của trang Vườn tập trung: đồng hồ ở trên, cây mọc theo giờ ở giữa, cây đã xong hai bên. */
export function FocusScene({ today, tasks, task, sessions, taskPicker }: Props) {
  const { state, running, left } = usePomodoro()
  const isLarge = useMediaQuery('(min-width: 64rem)')
  const isFresh = isFreshPhase(state)
  const { planted, phase } = state
  const isFocus = phase === 'focus'
  const justDone = planted !== null && isFresh
  const minutes = state.focusMinutes

  const findTitle = createTitleFinder(tasks)
  const done = sessions.filter((session) => session.completed && session.date === today)
  const grown = done.filter(({ id }) => id !== planted?.id)
  const shown = grown.slice(isLarge ? -8 : -6)

  const describeState = () => {
    if (justDone) return done.length > 0 ? `Phiên thứ ${done.length} hôm nay` : 'Vừa xong phiên'
    if (!running && !isFresh) return 'Đang tạm dừng'
    if (!isFocus) return phase === 'long' ? 'Nghỉ dài' : 'Nghỉ ngắn'
    const next = `phiên thứ ${done.length + 1}`
    return isFresh ? `Sẵn sàng cho ${next}` : `Đang tập trung, ${next}`
  }
  const describeTask = () => {
    if (justDone) {
      const title = findTitle(planted)
      return title === NO_TASK ? 'Đã lưu vào hôm nay' : `Đã lưu cho việc: ${title}`
    }
    if (!isFocus) return 'Đứng dậy, uống nước, nhìn ra xa'
    return task?.title ?? 'Chưa chọn việc đang làm'
  }
  const describeTrees = () => {
    if (done.length === 0) return 'Chạy hết một phiên là có cây tre đầu tiên'
    const count = `Hôm nay đã xong ${done.length} phiên`
    return shown.length < grown.length
      ? `${count}, đây là các cây mới nhất`
      : `${count}, mỗi phiên là một cây`
  }

  return (
    <div className="focus-scene">
      <div className="focus-sun" />
      <svg className="focus-hills" viewBox="0 0 1000 190" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 70Q220 -10 480 60T1000 30V190H0z" />
        <path d="M0 118Q300 92 560 112T1000 102V190H0z" />
      </svg>
      <div className="focus-text">
        <p>{describeState()}</p>
        {justDone ? (
          <strong className="focus-done">Xong {formatMinutes(minutes)}</strong>
        ) : (
          <strong role="timer">{formatLeft(left)}</strong>
        )}
        {(isFocus && taskPicker) || <p className="break-anywhere">{describeTask()}</p>}
      </div>
      <div className="focus-garden">
        <FocusTree
          minutes={minutes}
          progress={planted ? 1 : isFocus ? 1 - left / getLength(state) : null}
          running={running}
          plantedId={planted?.id ?? null}
          celebrating={justDone}
          grown={shown.map((session) => ({ ...session, title: findTitle(session) }))}
          large={isLarge}
        />
      </div>
      <p className="focus-ground">{describeTrees()}</p>
      <GardenGuide garden="focus" />
    </div>
  )
}
