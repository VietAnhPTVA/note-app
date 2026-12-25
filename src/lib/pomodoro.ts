import { toKey } from './date'

export type Phase = 'focus' | 'short' | 'long'

export const PHASE_NAMES: Record<Phase, string> = {
  focus: 'Tập trung',
  short: 'Nghỉ ngắn',
  long: 'Nghỉ dài',
}

export const PRESETS = {
  classic: { label: '25 / 5 phút', focus: 25, short: 5, long: 15 },
  deep: { label: '50 / 10 phút', focus: 50, short: 10, long: 20 },
}
export type Preset = keyof typeof PRESETS

/** Sau bấy nhiêu phiên tập trung thì tới lượt nghỉ dài. */
export const LONG_BREAK_EVERY = 4

export interface Pomodoro {
  preset: Preset
  phase: Phase
  /** Lúc hết giờ (ms), null là đang dừng. Tính theo đồng hồ nên tab ngủ cũng không sai giờ. */
  endsAt: number | null
  /** Thời gian còn lại lúc đang dừng. */
  remaining: number
  taskId: string | null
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
  sessions: 0,
  date: toKey(new Date()),
})

function read(): Pomodoro {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '') as Pomodoro
    return saved.preset in PRESETS && saved.phase in PHASE_NAMES ? saved : initial()
  } catch {
    return initial()
  }
}

export const timeLeft = (state: Pomodoro, now: number) =>
  // `now` có thể cũ hơn lúc bấm Bắt đầu một chút, nên chặn không cho vượt quá thời gian đã đặt.
  state.endsAt === null
    ? state.remaining
    : Math.min(state.remaining, Math.max(0, state.endsAt - now))

export const formatLeft = (ms: number) => {
  const seconds = Math.ceil(ms / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

/** Sang chặng kế tiếp và dừng ở đó, để người dùng tự bấm khi sẵn sàng. */
export function nextPhase(state: Pomodoro, completed: boolean, today: string): Pomodoro {
  const sessions =
    (state.date === today ? state.sessions : 0) + Number(completed && state.phase === 'focus')
  const isLong = completed && sessions % LONG_BREAK_EVERY === 0
  const phase = state.phase !== 'focus' ? 'focus' : isLong ? 'long' : 'short'
  return {
    ...state,
    phase,
    sessions,
    date: today,
    endsAt: null,
    remaining: minutes(state.preset, phase),
  }
}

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

let audio: AudioContext | undefined

export const pomodoro = {
  start: () => {
    // Trình duyệt chỉ cho phát tiếng nếu âm thanh được mở từ một cú bấm.
    if ('AudioContext' in window) audio ??= new AudioContext()
    save({ ...state, endsAt: Date.now() + state.remaining })
  },
  pause: () => save({ ...state, remaining: timeLeft(state, Date.now()), endsAt: null }),
  reset: () => save({ ...state, endsAt: null, remaining: minutes(state.preset, state.phase) }),
  skip: () => save(nextPhase(state, false, toKey(new Date()))),
  setPreset: (preset: Preset) =>
    save({ ...state, preset, endsAt: null, remaining: minutes(preset, state.phase) }),
  setTask: (taskId: string | null) => save({ ...state, taskId }),
  /** Kết thúc chặng nếu đã hết giờ. Trả về chặng vừa xong, null nếu chưa hết hoặc tab khác đã báo. */
  finish: (now: number): Phase | null => {
    const latest = read()
    if (latest.endsAt === null || latest.endsAt > now) return null
    save(nextPhase(latest, true, toKey(new Date())))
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
