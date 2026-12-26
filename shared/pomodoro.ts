export const PHASES = ['focus', 'short', 'long'] as const
export type Phase = (typeof PHASES)[number]

export const PHASE_NAMES: Record<Phase, string> = {
  focus: 'Tập trung',
  short: 'Nghỉ ngắn',
  long: 'Nghỉ dài',
}

/** App và máy chủ báo cùng một tag, nên cả hai cùng báo thì trình duyệt vẫn chỉ giữ một. Service worker cũng dùng tag này. */
export const POMODORO_TAG = 'note-pomodoro'

/** Chặng dài nhất mà máy chủ nhận hẹn giờ. */
export const MAX_PHASE_MS = 3 * 60 * 60_000

export const getPhaseNotice = (phase: Phase) => ({
  title: PHASE_NAMES[phase],
  body: phase === 'focus' ? 'Hết phiên tập trung. Nghỉ một chút nhé.' : 'Hết giờ nghỉ. Làm tiếp nhé.',
  tag: POMODORO_TAG,
})
