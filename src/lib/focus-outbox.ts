import { MAX_SESSION_BATCH, type FocusSession } from '../../shared/pomodoro'
import { api, ApiError } from './api'

export interface PendingSession extends FocusSession {
  /** Null là chưa biết, coi như của người đang đăng nhập. */
  userId: string | null
}

export const SESSIONS_PATH = '/pomodoro/sessions'
/** Mỗi phiên một khóa riêng, để hai tab cùng ghi không đè mất của nhau. */
const PREFIX = 'note.focus-session.'

function read(): PendingSession[] {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(PREFIX))
    .flatMap((key) => {
      try {
        return [JSON.parse(localStorage.getItem(key) ?? '') as PendingSession]
      } catch {
        return []
      }
    })
    .toSorted((a, b) => a.endedAt.localeCompare(b.endedAt))
}

let pending = read()
const listeners = new Set<() => void>()
const refresh = () => {
  pending = read()
  listeners.forEach((listener) => listener())
}

export function subscribePending(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener('storage', refresh)
    refresh()
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', refresh)
  }
}

/** Các phiên chưa gửi được lên máy chủ. */
export const getPending = () => pending

export function savePending(session: PendingSession) {
  localStorage.setItem(PREFIX + session.id, JSON.stringify(session))
  refresh()
}

/** Dữ liệu sai hoặc quá cũ thì gửi lại cũng vô ích. */
const isRejected = (error: unknown) => error instanceof ApiError && error.status === 400

let sending: Promise<void> | null = null

async function send(userId: string, onSent: (sessions: FocusSession[]) => void) {
  // Đọc lại sau mỗi lượt, để phiên vừa thêm trong lúc đang gửi cũng được gửi luôn.
  while (true) {
    const batch = read()
      .filter((item) => item.userId === null || item.userId === userId)
      .slice(0, MAX_SESSION_BATCH)
      .map(({ userId: _userId, ...session }): FocusSession => session)
    if (batch.length === 0) return
    try {
      await api('POST', SESSIONS_PATH, batch)
      onSent(batch)
    } catch (error) {
      if (!isRejected(error)) throw error
      console.error('Máy chủ không nhận phiên tập trung:', error)
    }
    batch.forEach(({ id }) => localStorage.removeItem(PREFIX + id))
    refresh()
  }
}

/** Bỏ tên việc của các phiên chưa gửi được, để người dùng sau trên máy này không đọc được. */
export const hidePendingTitles = () =>
  read().forEach((session) => savePending({ ...session, title: null }))

/** Gửi các phiên đang chờ. Lỗi mạng thì phiên vẫn nằm lại máy để gửi sau. */
export const sendPending = (userId: string, onSent: (sessions: FocusSession[]) => void) =>
  (sending ??= send(userId, onSent).finally(() => {
    sending = null
  }))
