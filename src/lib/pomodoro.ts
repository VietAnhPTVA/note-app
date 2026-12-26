import { PHASE_NAMES, type Phase } from '../../shared/pomodoro'
import { toKey } from './date'
import { savePending } from './focus-outbox'
import { createId } from './id'

export const PRESETS = {
  classic: { label: '25 / 5 phút', focus: 25, short: 5, long: 15 },
  deep: { label: '50 / 10 phút', focus: 50, short: 10, long: 20 },
}
export type Preset = keyof typeof PRESETS

/** Sau bấy nhiêu phiên tập trung thì tới lượt nghỉ dài. */
export const LONG_BREAK_EVERY = 4

interface Planted {
  id: string
  taskId: string | null
  title: string | null
  /** Đã chọn làm tiếp việc này ở phiên sau. */
  continued: boolean
}

export interface Pomodoro {
  preset: Preset
  phase: Phase
  /** Lúc hết giờ (ms), null là đang dừng. Tính theo đồng hồ nên tab ngủ cũng không sai giờ. */
  endsAt: number | null
  /** Thời gian còn lại lúc đang dừng. */
  remaining: number
  taskId: string | null
  /** Tên của việc đang chọn, để lưu kèm phiên. */
  taskTitle: string | null
  /** Id của phiên đang chạy dở, tạo lúc bấm Bắt đầu. */
  runId: string | null
  /** Lúc bấm tạm dừng (ms), để phiên bỏ dở được tính vào đúng ngày. */
  pausedAt: number | null
  /** Phiên vừa chạy hết, giữ tới khi nghỉ xong để cây tre vẫn đứng đó. */
  planted: Planted | null
  /** Người dùng của đồng hồ này trên máy dùng chung. */
  userId: string | null
  /** Số phiên tập trung đã xong trong ngày `date`. */
  sessions: number
  date: string
}

const STORAGE_KEY = 'note.pomodoro'
const minutes = (preset: Preset, phase: Phase) => PRESETS[preset][phase] * 60_000

const initial = (): Pomodoro => ({
  preset: 'classic',
  phase: 'focus',
  endsAt: null,
  remaining: minutes('classic', 'focus'),
  taskId: null,
  taskTitle: null,
  runId: null,
  pausedAt: null,
  planted: null,
  userId: null,
  sessions: 0,
  date: toKey(new Date()),
})

function read(): Pomodoro {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '') as Pomodoro
    return saved.preset in PRESETS && saved.phase in PHASE_NAMES ? { ...initial(), ...saved } : initial()
  } catch {
    return initial()
  }
}

export const timeLeft = (state: Pomodoro, now: number) =>
  // `now` có thể cũ hơn lúc bấm Bắt đầu một chút, nên chặn không cho vượt quá thời gian đã đặt.
  state.endsAt === null
    ? state.remaining
    : Math.min(state.remaining, Math.max(0, state.endsAt - now))

export const getLength = ({ preset, phase }: Pomodoro) => minutes(preset, phase)

/** Chưa bấm chạy, hoặc vừa đặt lại. */
export const isFreshPhase = (state: Pomodoro) =>
  state.endsAt === null && state.remaining === getLength(state)

export const formatLeft = (ms: number) => {
  const seconds = Math.ceil(ms / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

/**
 * Sang chặng kế tiếp và dừng ở đó, để người dùng tự bấm khi sẵn sàng. `doneElsewhere` là số phiên
 * trong ngày đã lưu vào tài khoản, có thể nhiều hơn ở máy này nếu dùng nhiều thiết bị.
 */
export function nextPhase(
  state: Pomodoro,
  completed: boolean,
  today: string,
  doneElsewhere = 0,
): Pomodoro {
  const isFocusDone = completed && state.phase === 'focus'
  const sessions =
    Math.max(state.date === today ? state.sessions : 0, doneElsewhere) + Number(isFocusDone)
  const isLong = completed && sessions % LONG_BREAK_EVERY === 0
  const phase = state.phase !== 'focus' ? 'focus' : isLong ? 'long' : 'short'
  return {
    ...state,
    phase,
    sessions,
    date: today,
    endsAt: null,
    runId: null,
    pausedAt: null,
    planted: isFocusDone
      ? { id: getRunId(state), taskId: state.taskId, title: state.taskTitle, continued: false }
      : null,
    remaining: minutes(state.preset, phase),
  }
}

/** Đồng hồ chạy từ bản app cũ thì chưa có `runId`, lấy giờ kết thúc để mọi tab ra cùng một id. */
const getRunId = (state: Pomodoro) => state.runId ?? `run-${state.endsAt ?? state.remaining}`

// Nằm ngoài React để đồng hồ chạy tiếp khi đổi trang, và chỉ phần hiện giờ mới render mỗi giây.
let state = read()
const listeners = new Set<() => void>()
const refresh = () => {
  state = read()
  listeners.forEach((listener) => listener())
}
const save = (next: Pomodoro) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  refresh()
}

export function subscribe(listener: () => void) {
  // Tab khác bấm chạy hoặc dừng thì tab này theo.
  if (listeners.size === 0) window.addEventListener('storage', refresh)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', refresh)
  }
}

export const getPomodoro = () => state

/** Ghi thời gian tập trung vào hàng chờ gửi. Trả về số phút, 0 nếu chưa đủ một phút hoặc là giờ nghỉ. */
function record(run: Pomodoro, endedAt: number, left: number) {
  const length = minutes(run.preset, run.phase)
  const worked = Math.floor((length - left) / 60_000)
  if (run.phase !== 'focus' || worked < 1) return 0
  savePending({
    id: getRunId(run),
    userId: run.userId,
    taskId: run.taskId,
    title: run.taskTitle,
    date: toKey(new Date(endedAt)),
    endedAt: new Date(endedAt).toISOString(),
    minutes: worked,
    completed: left === 0,
  })
  return worked
}

/** Bỏ dở chặng đang chạy. Phiên tập trung thì vẫn cộng số phút đã làm. */
function abandon(run: Pomodoro) {
  const now = Date.now()
  const endedAt = run.endsAt === null ? (run.pausedAt ?? now) : Math.min(now, run.endsAt)
  return record(run, endedAt, timeLeft(run, now))
}

let audio: AudioContext | undefined

export const pomodoro = {
  start: () => {
    // Trình duyệt chỉ cho phát tiếng nếu âm thanh được mở từ một cú bấm.
    if ('AudioContext' in window) audio ??= new AudioContext()
    save({
      ...state,
      endsAt: Date.now() + state.remaining,
      runId: state.runId ?? createId(),
      pausedAt: null,
    })
  },
  pause: () => {
    const now = Date.now()
    save({ ...state, remaining: timeLeft(state, now), endsAt: null, pausedAt: now })
  },
  /** Trả về số phút tập trung vừa được cộng, `skip` cũng vậy. */
  reset: () => {
    const run = read()
    const worked = abandon(run)
    save({
      ...run,
      endsAt: null,
      runId: null,
      pausedAt: null,
      remaining: minutes(run.preset, run.phase),
    })
    return worked
  },
  skip: () => {
    const run = read()
    const worked = abandon(run)
    save(nextPhase(run, false, toKey(new Date())))
    return worked
  },
  setPreset: (preset: Preset) =>
    save({ ...state, preset, endsAt: null, remaining: minutes(preset, state.phase) }),
  setTask: (task: { id: string; title: string } | null) =>
    save({ ...state, taskId: task?.id ?? null, taskTitle: task?.title ?? null }),
  /** Giữ việc vừa làm cho phiên sau. */
  continueTask: () =>
    state.planted && save({ ...state, planted: { ...state.planted, continued: true } }),
  /** Máy dùng chung mà đổi người thì đồng hồ của người trước bị bỏ. */
  claim: (userId: string) => {
    if (state.userId === userId) return
    save(state.userId === null ? { ...state, userId } : { ...initial(), userId })
  },
  /** Đăng xuất: dừng hẳn và quên hết. Trả về người dùng của đồng hồ. */
  close: () => {
    const run = read()
    abandon(run)
    save(initial())
    return run.userId
  },
  /** Kết thúc chặng nếu đã hết giờ. Trả về chặng vừa xong, null nếu chưa hết hoặc tab khác đã báo. */
  finish: (now: number, countDone: (date: string) => number = () => 0): Phase | null => {
    const latest = read()
    if (latest.endsAt === null || latest.endsAt > now) return null
    // Mở lại app rất lâu sau khi hết giờ thì phiên vẫn thuộc về ngày nó kết thúc.
    record(latest, latest.endsAt, 0)
    const date = toKey(new Date(latest.endsAt))
    save(nextPhase(latest, true, date, countDone(date)))
    return latest.phase
  },
}

/** Hai tiếng bíp ngắn, tạo tại chỗ nên không cần file âm thanh. */
export function beep() {
  if (!audio) return
  for (const delay of [0, 0.3]) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    gain.gain.value = 0.15
    oscillator.frequency.value = 880
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(audio.currentTime + delay)
    oscillator.stop(audio.currentTime + delay + 0.18)
  }
}
