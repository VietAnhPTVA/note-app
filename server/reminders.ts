import { TZDate } from '@date-fns/tz'
import { eq, inArray } from 'drizzle-orm'
import { toKey, shiftDays } from '../src/lib/date.ts'
import { getDueSlots, getReminder } from '../src/lib/reminders.ts'
import { expandTasks } from '../src/lib/repeat.ts'
import { isOwnTask } from '../src/lib/tasks.ts'
import { isVisibleTo } from './access.ts'
import type { Database } from './db/client.ts'
import { member, pushSubscription, reminderSlot, session, task } from './db/schema.ts'
import type { PushSender } from './push.ts'

const MINUTE_MS = 60_000

/** Lấy mọi thiết bị kèm mốc đã xét, và ghi ngay mốc mới để không lượt nào khác gửi trùng. */
const claimDevices = (db: Database, now: Date) =>
  db.transaction(async (tx) => {
    const devices = await tx
      .select({ device: pushSubscription, userId: session.userId })
      .from(pushSubscription)
      .innerJoin(session, eq(session.id, pushSubscription.sessionId))
      .for('update', { of: pushSubscription })
    if (devices.length > 0) await tx.update(pushSubscription).set({ checkedAt: now })
    return devices
  })

/** Việc của một người như app đang tính, đã trải việc lặp lại ra từng ngày. */
async function getUserTasks(db: Database, userId: string, today: string) {
  const [rows, members] = await Promise.all([
    db.select().from(task).where(isVisibleTo(db, task, userId)).orderBy(task.createdAt),
    db.select({ id: member.id }).from(member).where(eq(member.userId, userId)),
  ])
  const memberIds = new Set(members.map(({ id }) => id))
  // Hai tháng là đủ để thấy lần gần nhất của việc hằng tháng.
  const tasks = expandTasks(rows, [{ from: shiftDays(today, -62), to: today }])
  return tasks.filter((item) => isOwnTask(item, memberIds))
}

/** Gửi nhắc tới các thiết bị có khung giờ vừa đến kể từ lần xét trước. */
export async function sendDueReminders(db: Database, push: PushSender, now = new Date()) {
  const devices = await claimDevices(db, now)
  if (devices.length === 0) return
  const userIds = devices.map(({ userId }) => userId)
  const slots = await db.select().from(reminderSlot).where(inArray(reminderSlot.userId, userIds))

  const remind = async ({ device, userId }: (typeof devices)[number]) => {
    // TZDate mang theo múi giờ của thiết bị, nên giờ và thứ tính đúng dù máy chủ đặt ở đâu.
    const localNow = new TZDate(now, device.timeZone)
    const ownSlots = slots.filter((slot) => slot.userId === userId)
    if (getDueSlots(ownSlots, device.checkedAt, localNow).length === 0) return

    const tasks = await getUserTasks(db, userId, toKey(localNow))
    const reminder = getReminder(ownSlots, tasks, device.checkedAt, localNow)
    if (!reminder || (await push.send(device, reminder))) return
    await db.delete(pushSubscription).where(eq(pushSubscription.endpoint, device.endpoint))
  }

  const results = await Promise.allSettled(devices.map(remind))
  for (const result of results) {
    if (result.status === 'rejected') console.error('Chưa gửi được nhắc việc:', result.reason)
  }
}

/** Xét khung giờ vào đầu mỗi phút. Trả về hàm để dừng. */
export function startReminders(db: Database, push: PushSender) {
  let timer: NodeJS.Timeout
  let stopped = false

  const run = async () => {
    await sendDueReminders(db, push).catch((error) =>
      console.error('Chưa xét được khung giờ nhắc:', error),
    )
    if (!stopped) timer = setTimeout(run, MINUTE_MS - (Date.now() % MINUTE_MS))
  }
  void run()

  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
