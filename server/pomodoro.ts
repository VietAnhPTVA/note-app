import { eq, lte, min } from 'drizzle-orm'
import { getPhaseNotice, type Phase } from '../shared/pomodoro.ts'
import type { Database } from './db/client.ts'
import { pomodoroAlarm, pushSubscription } from './db/schema.ts'
import { isTemporary, type PushSender } from './push.ts'

/** Chờ thêm chừng này, để app đang mở kịp tự báo và hủy hẹn. */
export const GRACE_MS = 3_000
/** Trễ quá chừng này thì thôi báo, ví dụ máy chủ vừa tắt một lúc lâu. */
const EXPIRY_MS = 10 * 60_000
/** Vẫn xem lại định kỳ, vì lúc deploy hẹn giờ có thể do máy chủ kia nhận. */
const MAX_WAIT_MS = 60_000
const RETRY_MS = 10_000

type Alarm = typeof pomodoroAlarm.$inferSelect

/** Trả về false khi cần thử lại. */
async function deliver(db: Database, push: PushSender, alarm: Alarm) {
  const { sessionId, phase, endsAt } = alarm
  const isDevice = eq(pushSubscription.sessionId, sessionId)
  const [device] = await db.select().from(pushSubscription).where(isDevice)
  if (!device) return true
  try {
    const expiresAt = endsAt.getTime() + EXPIRY_MS
    const sent = await push.send(device, { ...getPhaseNotice(phase), kind: 'pomodoro', expiresAt })
    if (!sent) await db.delete(pushSubscription).where(eq(pushSubscription.endpoint, device.endpoint))
    return true
  } catch (error) {
    console.error('Chưa báo được hết giờ Pomodoro:', error)
    if (!isTemporary(error)) return true
    // Trong lúc gửi, người dùng có thể đã bấm chạy chặng mới. Khi đó giữ hẹn mới.
    await db.insert(pomodoroAlarm).values(alarm).onConflictDoNothing()
    return false
  }
}

/** Gửi mọi hẹn đã tới giờ. Xóa trước khi gửi: hai máy chủ cùng chạy thì bên nào xóa được bên đó gửi. */
export async function sendDueAlarms(db: Database, push: PushSender, now = new Date()) {
  const due = await db
    .delete(pomodoroAlarm)
    .where(lte(pomodoroAlarm.endsAt, new Date(now.getTime() - GRACE_MS)))
    .returning()
  const fresh = due.filter(({ endsAt }) => endsAt.getTime() + EXPIRY_MS > now.getTime())
  const results = await Promise.all(fresh.map((alarm) => deliver(db, push, alarm)))
  return results.every(Boolean)
}

export interface PomodoroAlarms {
  /** Hẹn cho một thiết bị, thay hẹn cũ. Trả về false khi thiết bị chưa bật thông báo. */
  set: (sessionId: string, phase: Phase, remaining: number) => Promise<boolean>
  cancel: (sessionId: string) => Promise<void>
}

/** Báo hết giờ Pomodoro. Hẹn đúng lúc hết giờ, vì lượt quét mỗi phút của nhắc việc báo trễ tới một phút. */
export function startPomodoroAlarms(db: Database, push: PushSender) {
  let timer: NodeJS.Timeout | undefined
  let stopped = false
  const running = new Set<Promise<void>>()

  const run = async () => {
    let wait = MAX_WAIT_MS
    try {
      const finished = await sendDueAlarms(db, push)
      const [{ next }] = await db.select({ next: min(pomodoroAlarm.endsAt) }).from(pomodoroAlarm)
      if (next) wait = next.getTime() + GRACE_MS - Date.now()
      if (!finished) wait = Math.max(wait, RETRY_MS)
    } catch (error) {
      console.error('Chưa xét được hẹn giờ Pomodoro:', error)
    }
    wakeIn(wait)
  }
  const check = () => {
    const current = run().finally(() => running.delete(current))
    running.add(current)
  }

  let wakeAt = Infinity
  /** Giữ lần thức sớm nhất, vì nhiều hẹn có thể được đặt cùng lúc. */
  function wakeIn(ms: number) {
    const at = Date.now() + Math.min(Math.max(ms, 0), MAX_WAIT_MS)
    if (stopped || at >= wakeAt) return
    clearTimeout(timer)
    wakeAt = at
    timer = setTimeout(() => {
      wakeAt = Infinity
      check()
    }, at - Date.now())
  }
  check()

  const alarms: PomodoroAlarms = {
    set: async (sessionId, phase, remaining) => {
      // Tính theo đồng hồ của máy chủ, vì giờ trên máy người dùng có thể lệch.
      const values = { phase, endsAt: new Date(Date.now() + remaining) }
      const saved = await db.transaction(async (tx) => {
        const [device] = await tx
          .select({ sessionId: pushSubscription.sessionId })
          .from(pushSubscription)
          .where(eq(pushSubscription.sessionId, sessionId))
          .for('key share')
        if (!device) return false
        await tx
          .insert(pomodoroAlarm)
          .values({ ...values, sessionId })
          .onConflictDoUpdate({ target: pomodoroAlarm.sessionId, set: values })
        return true
      })
      if (saved) wakeIn(remaining + GRACE_MS)
      return saved
    },
    cancel: async (sessionId) => {
      await db.delete(pomodoroAlarm).where(eq(pomodoroAlarm.sessionId, sessionId))
    },
  }

  return {
    alarms,
    /** Dừng, chờ gửi nốt lượt đang dở. */
    stop: async () => {
      stopped = true
      clearTimeout(timer)
      await Promise.all(running)
    },
  }
}
