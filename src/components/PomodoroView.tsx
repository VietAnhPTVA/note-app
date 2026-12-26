import { Check, Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { MAX_SESSION_MINUTES, type FocusSession } from '../../shared/pomodoro'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePomodoro } from '../hooks/usePomodoro'
import type { Push } from '../hooks/usePush'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatMinutes } from '../lib/date'
import { findLabel } from '../lib/labels'
import {
  FOCUS_CHOICES,
  getMinutes,
  isFreshPhase,
  LONG_BREAK_EVERY,
  MAX_BREAK_MINUTES,
  pomodoro,
} from '../lib/pomodoro'
import { sortTasks } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { FocusScene } from './FocusScene'
import { FocusTasks } from './FocusTasks'
import { FocusToday } from './FocusToday'
import { MINUTES_PER_PART } from './FocusTree'
import { MinutesField } from './MinutesField'
import { PomodoroNotice } from './PomodoroNotice'
import { SegmentedField } from './SegmentedField'
import { SelectField } from './SelectField'

const FOCUS_OPTIONS = FOCUS_CHOICES.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} phút`,
}))

interface Props {
  today: DateKey
  tasks: Task[]
  sessions: FocusSession[]
  push: Push
  onFinishTask: (task: Task) => void
  onNotify: (text: string) => void
}

export function PomodoroView({ today, tasks, sessions, push, onFinishTask, onNotify }: Props) {
  const { labels } = useWorkspace()
  const { state, running } = usePomodoro()
  const isFresh = isFreshPhase(state)
  const { planted } = state
  const isFocus = state.phase === 'focus'
  const justDone = planted !== null && isFresh

  // Đủ rộng thì danh sách việc nằm hẳn ra cột bên cạnh, hẹp hơn thì gom vào ô chọn.
  const isWide = useMediaQuery('(min-width: 80rem)')
  const todayTasks = sortTasks(tasks.filter((task) => task.date === today))
  const openTasks = todayTasks.filter((task) => !task.done)
  const task = openTasks.find((item) => item.id === state.taskId)
  const plantedTask = planted?.taskId
    ? tasks.find((item) => item.id === planted.taskId)
    : undefined

  const selectTask = (id: string | null) =>
    pomodoro.setTask(openTasks.find((item) => item.id === id) ?? null)
  const start = () => {
    // Việc chọn từ trước mà đã xong hoặc đã dời ngày thì phiên mới không tính cho nó nữa.
    if (isFocus && isFresh) pomodoro.setTask(task ?? null)
    pomodoro.start()
  }
  const stop = (action: () => number) => () => {
    const minutes = action()
    if (minutes > 0) {
      onNotify(`Đã cộng ${formatMinutes(minutes)} vào hôm nay. Phiên bỏ dở không thành cây.`)
    }
  }

  return (
    <div className="stack focus-page">
      <header className="page-header">
        <div>
          <h1>Tập trung</h1>
          <p>
            Cứ {MINUTES_PER_PART} phút tre mọc thêm một đốt. Cứ {LONG_BREAK_EVERY} phiên thì nghỉ
            dài {getMinutes(state, 'long')} phút.
          </p>
        </div>
      </header>

      <div className="columns columns-start">
        <section className="card pomodoro" aria-label="Đồng hồ">
          <FocusScene today={today} tasks={tasks} task={task} sessions={sessions} />

          {isFocus && isFresh && (
            <div className="pomodoro-setup" role="group" aria-label="Độ dài phiên">
              <SegmentedField
                label="Chọn nhanh"
                value={String(state.focusMinutes)}
                options={FOCUS_OPTIONS}
                onChange={(value) => pomodoro.setFocusMinutes(Number(value))}
              />
              <div>
                <MinutesField
                  label="Tập trung"
                  value={state.focusMinutes}
                  max={MAX_SESSION_MINUTES}
                  onChange={pomodoro.setFocusMinutes}
                />
                <MinutesField
                  label="Nghỉ"
                  value={state.breakMinutes}
                  max={MAX_BREAK_MINUTES}
                  onChange={pomodoro.setBreakMinutes}
                />
              </div>
            </div>
          )}

          {justDone && plantedTask && (
            <div className="pomodoro-question" role="group" aria-label="Việc vừa làm">
              {plantedTask.done ? (
                <p>Đã tick xong việc này.</p>
              ) : planted.continued ? (
                <p>Phiên sau sẽ làm tiếp việc này.</p>
              ) : (
                <>
                  <strong>Việc này xong chưa?</strong>
                  <div>
                    <button className="button" onClick={() => onFinishTask(plantedTask)}>
                      <Check />
                      Đã xong
                    </button>
                    <button className="button" onClick={pomodoro.continueTask}>
                      Làm thêm phiên nữa
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {justDone ? (
            <div className="pomodoro-actions">
              <button className="button button-primary" onClick={start}>
                <Play />
                {state.phase === 'long' ? 'Nghỉ dài' : 'Nghỉ'} {getMinutes(state, state.phase)} phút
              </button>
              <button className="button" onClick={pomodoro.skip}>
                Bỏ qua giờ nghỉ
              </button>
            </div>
          ) : (
            <div className="pomodoro-actions">
              <button className="button" disabled={isFresh} onClick={stop(pomodoro.reset)}>
                <RotateCcw />
                Đặt lại
              </button>
              <button
                className="button button-primary"
                onClick={running ? pomodoro.pause : start}
              >
                {running ? <Pause /> : <Play />}
                {running ? 'Tạm dừng' : isFresh ? 'Bắt đầu' : 'Chạy tiếp'}
              </button>
              <button className="button" onClick={stop(pomodoro.skip)}>
                <SkipForward />
                Bỏ qua
              </button>
            </div>
          )}

          {isFocus && (!isWide || task) && (
            <div className="pomodoro-task">
              {!isWide && (
                <SelectField
                  label="Đang làm"
                  value={task?.id ?? ''}
                  options={[
                    {
                      value: '',
                      label: openTasks.length > 0 ? 'Chọn việc đang làm' : 'Hôm nay hết việc',
                    },
                    ...openTasks.map((item) => ({
                      value: item.id,
                      label: item.title,
                      dot: findLabel(labels, item.label)?.color,
                    })),
                  ]}
                  onChange={(id) => selectTask(id || null)}
                />
              )}
              {task && (
                <button className="text-button" onClick={() => onFinishTask(task)}>
                  Đánh dấu xong việc này
                </button>
              )}
            </div>
          )}
        </section>
        <div className="stack">
          {isWide && (
            <FocusTasks tasks={todayTasks} currentId={task?.id ?? null} onSelect={selectTask} />
          )}
          <FocusToday today={today} tasks={tasks} sessions={sessions} />
          <PomodoroNotice push={push} />
        </div>
      </div>
    </div>
  )
}
