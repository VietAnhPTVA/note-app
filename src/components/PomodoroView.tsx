import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import type { CSSProperties } from 'react'
import { PHASE_NAMES } from '../../shared/pomodoro'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePomodoro } from '../hooks/usePomodoro'
import type { Push } from '../hooks/usePush'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { findLabel } from '../lib/labels'
import {
  formatLeft,
  LONG_BREAK_EVERY,
  pomodoro,
  PRESETS,
  type Preset,
} from '../lib/pomodoro'
import { sortTasks } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { FocusTasks } from './FocusTasks'
import { PomodoroNotice } from './PomodoroNotice'
import { SegmentedField } from './SegmentedField'
import { SelectField } from './SelectField'

const PRESET_OPTIONS = (Object.keys(PRESETS) as Preset[]).map((value) => ({
  value,
  label: PRESETS[value].label,
}))

interface Props {
  today: DateKey
  tasks: Task[]
  actions: TaskActions
  push: Push
}

export function PomodoroView({ today, tasks, actions, push }: Props) {
  const { labels } = useWorkspace()
  const { state, running, left } = usePomodoro()
  const length = PRESETS[state.preset][state.phase] * 60_000
  const isFresh = !running && state.remaining === length
  const sessions = state.date === today ? state.sessions : 0

  // Đủ rộng thì danh sách việc nằm hẳn ra cột bên cạnh, hẹp hơn thì gom vào ô chọn.
  const isWide = useMediaQuery('(min-width: 80rem)')
  const todayTasks = sortTasks(tasks.filter((task) => task.date === today))
  const openTasks = todayTasks.filter((task) => !task.done)
  const task = openTasks.find((item) => item.id === state.taskId)

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Tập trung</h1>
          <p>
            Cứ {LONG_BREAK_EVERY} phiên tập trung thì có một lần nghỉ dài. Đổi trang đồng hồ vẫn
            chạy.
          </p>
        </div>
        {isFresh && (
          <SegmentedField
            label="Độ dài phiên"
            value={state.preset}
            options={PRESET_OPTIONS}
            onChange={pomodoro.setPreset}
          />
        )}
      </header>

      <div className="columns columns-start">
        <section className="card pomodoro" aria-label="Đồng hồ">
          <div
            className="pomodoro-dial"
            style={{ '--progress': `${(1 - left / length) * 100}%` } as CSSProperties}
          >
            <div>
              <span>{PHASE_NAMES[state.phase]}</span>
              <strong role="timer">{formatLeft(left)}</strong>
              <span>{sessions} phiên hôm nay</span>
            </div>
          </div>
          <div className="pomodoro-actions">
            <button
              className="icon-button"
              aria-label="Đặt lại"
              disabled={isFresh}
              onClick={pomodoro.reset}
            >
              <RotateCcw />
            </button>
            <button
              className="button button-primary"
              onClick={running ? pomodoro.pause : pomodoro.start}
            >
              {running ? <Pause /> : <Play />}
              {running ? 'Tạm dừng' : isFresh ? 'Bắt đầu' : 'Chạy tiếp'}
            </button>
            <button className="icon-button" aria-label="Bỏ qua chặng này" onClick={pomodoro.skip}>
              <SkipForward />
            </button>
          </div>
          <div className="pomodoro-task">
            {isWide ? (
              task && <strong className="break-anywhere">{task.title}</strong>
            ) : (
              <SelectField
                label="Đang làm"
                value={task?.id ?? ''}
                options={[
                  { value: '', label: openTasks.length > 0 ? 'Chọn việc đang làm' : 'Hôm nay hết việc' },
                  ...openTasks.map((item) => ({
                    value: item.id,
                    label: item.title,
                    dot: findLabel(labels, item.label)?.color,
                  })),
                ]}
                onChange={(id) => pomodoro.setTask(id || null)}
              />
            )}
            {task && (
              <button className="button" onClick={() => actions.setDone(task, true)}>
                Đánh dấu xong
              </button>
            )}
          </div>
        </section>
        <div className="stack">
          {isWide && (
            <FocusTasks tasks={todayTasks} currentId={task?.id ?? null} onSelect={pomodoro.setTask} />
          )}
          <PomodoroNotice push={push} />
        </div>
      </div>
    </div>
  )
}
