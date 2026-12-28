import { TZDate } from '@date-fns/tz'
import { and, eq, gte, inArray, isNotNull, lt, or } from 'drizzle-orm'
import { DEFAULT_PREFERENCES, MAX_LEAD_MINUTES } from '../shared/reminders.ts'
import { toKey, shiftDays } from '../src/lib/date.ts'
import { getDueSlots, getReminders, isReviewDue, isSnoozeDue, type Reminder } from '../src/lib/reminders.ts'
import { expandTasks } from '../src/lib/repeat.ts'
import { isOwnTask } from '../src/lib/tasks.ts'
import { isVisibleTo } from './access.ts'
import type { Database } from './db/client.ts'
import {
  member,
  pushSubscription,
  reminderPreference,
  reminderSlot,
  reminderSnooze,
  sentReminder,
  session,
  task,
} from './db/schema.ts'
import { isTemporary, type PushSender } from './push.ts'

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
/** Dài hơn mọi khoảng mà một lời nhắc còn có thể được gửi lại. */
const SENT_KEPT_MS = MAX_LEAD_MINUTES * MINUTE_MS + 2 * DAY_MS

type Device = typeof pushSubscription.$inferSelect

/** Việc của một người như app đang tính, đã trải việc lặp lại ra từng ngày. */
async function getUserTasks(db: Database, userId: string, today: string, withOverdue: boolean, commonLead: number) {
  // Hai tháng là đủ để thấy lần gần nhất của việc hằng tháng.
  const from = shiftDays(today, withOverdue ? -62 : -1)
  // Mỗi phút đều hỏi, nên chỉ lấy việc cũ khi cần nhắc việc quá hạn.
  const isRecent = or(
    isNotNull(task.repeat),
    gte(task.date, from),
    gte(task.seriesDate, from),
  )
  const [rows, members] = await Promise.all([
    db
      .select()
      .from(task)
      .where(and(isVisibleTo(db, task, userId), withOverdue ? undefined : isRecent))
      .orderBy(task.createdAt),
    db.select({ id: member.id }).from(member).where(eq(member.userId, userId)),
  ])
  const memberIds = new Set(members.map(({ id }) => id))
  // Việc báo trước nhiều ngày thì phải thấy được từ hôm nay.
  const leadDays = Math.ceil(Math.max(commonLead, ...rows.map((row) => row.leadMinutes ?? 0)) / 1440)
  const range = { from, to: shiftDays(today, 1 + leadDays) }
  return expandTasks(rows, [range]).filter((item) => isOwnTask(item, memberIds))
}

/** Có việc nào tự đặt mức nhắc không, để khỏi lấy hết việc của người đã tắt mọi mức chung. */
async function hasOwnLead(db: Database, userId: string) {
  const [found] = await db
    .select({ id: task.id })
    .from(task)
    .where(and(gte(task.leadMinutes, 0), isVisibleTo(db, task, userId)))
    .limit(1)
  return Boolean(found)
}

/**
 * Gửi một lời nhắc, đúng một lần cho mỗi thiết bị. Ghi tag trước khi gửi: lúc deploy có hai máy chủ
 * chạy cùng lúc, bên nào ghi được thì bên đó gửi. Trả về false khi cần thử lại ở phút sau.
 */
async function deliver(db: Database, push: PushSender, device: Device, reminder: Reminder, now: Date) {
  const { sessionId, endpoint } = device
  const claim = { sessionId, tag: reminder.tag }
  const claimed = await db
    .insert(sentReminder)
    .values({ ...claim, sentAt: now })
    .onConflictDoNothing()
    .returning()
  if (claimed.length === 0) return true

  try {
    if (!(await push.send(device, reminder))) {
      await db.delete(pushSubscription).where(eq(pushSubscription.endpoint, endpoint))
    }
    return true
  } catch (error) {
    console.error('Chưa gửi được nhắc việc:', error)
    if (!isTemporary(error)) return true
    await db
      .delete(sentReminder)
      .where(and(eq(sentReminder.sessionId, sessionId), eq(sentReminder.tag, claim.tag)))
    return false
  }
}

/** Gửi mọi lời nhắc đến hạn kể từ lần xét trước của từng thiết bị. */
export async function sendDueReminders(db: Database, push: PushSender, now = new Date()) {
  const devices = await db
    .select({ device: pushSubscription, userId: session.userId })
    .from(pushSubscription)
    .innerJoin(session, eq(session.id, pushSubscription.sessionId))
  if (devices.length === 0) return
  const userIds = devices.map(({ userId }) => userId)
  const [slots, preferences, snoozes] = await Promise.all([
    db.select().from(reminderSlot).where(inArray(reminderSlot.userId, userIds)),
    db.select().from(reminderPreference).where(inArray(reminderPreference.userId, userIds)),
    db.select().from(reminderSnooze).where(inArray(reminderSnooze.userId, userIds)),
  ])

  /** Trả về false khi còn lời nhắc phải thử lại. */
  const remind = async ({ device, userId }: (typeof devices)[number]) => {
    // TZDate mang theo múi giờ của thiết bị, nên giờ và thứ tính đúng dù máy chủ đặt ở đâu.
    const to = new TZDate(now, device.timeZone)
    const from = device.checkedAt
    const ownSlots = slots.filter((slot) => slot.userId === userId)
    const ownPreferences =
      preferences.find((item) => item.userId === userId) ?? DEFAULT_PREFERENCES
    const ownSnoozes = snoozes
      .filter((snooze) => snooze.userId === userId)
      .map((snooze) => ({ ...snooze, id: snooze.taskId }))
    const hasSlot = getDueSlots(ownSlots, from, to).length > 0
    const hasReview = isReviewDue(ownPreferences, from, to)
    const hasSnooze = ownSnoozes.some((snooze) => isSnoozeDue(snooze, from, to))
    // Việc có thể đã quá hạn khi tới lúc nhắc lại, nên cũng cần lấy cả việc cũ.
    const withOverdue = hasSlot || hasReview || hasSnooze
    const isOff = ownPreferences.leadMinutes === null && !ownPreferences.dayBefore
    if (isOff && !withOverdue && !(await hasOwnLead(db, userId))) return true

    const tasks = await getUserTasks(db, userId, toKey(to), withOverdue, ownPreferences.leadMinutes ?? 0)
    const reminders = getReminders({
      slots: ownSlots,
      tasks,
      preferences: ownPreferences,
      snoozes: ownSnoozes,
      from,
      to,
    })
    const results = await Promise.all(
      reminders.map((reminder) => deliver(db, push, device, reminder, now)),
    )
    return results.every(Boolean)
  }

  const results = await Promise.allSettled(devices.map(remind))
  for (const result of results) {
    if (result.status === 'rejected') console.error('Chưa xét được nhắc việc:', result.reason)
  }
  // Mốc chỉ tiến sau khi gửi xong, nên máy chủ tắt giữa chừng thì lần chạy sau xét lại từ mốc cũ.
  const finished = devices.filter((_, index) => {
    const result = results[index]
    return result.status === 'fulfilled' && result.value
  })
  if (finished.length === 0) return
  const sessionIds = finished.map(({ device }) => device.sessionId)
  await db
    .update(pushSubscription)
    .set({ checkedAt: now })
    .where(and(inArray(pushSubscription.sessionId, sessionIds), lt(pushSubscription.checkedAt, now)))
}

/** Dọn các tag cũ và lời nhắc lại đã qua, không thì bảng cứ dài mãi. */
async function forgetOldReminders(db: Database, now = Date.now()) {
  const oldest = new Date(now - SENT_KEPT_MS)
  await db.delete(sentReminder).where(lt(sentReminder.sentAt, oldest))
  await db.delete(reminderSnooze).where(lt(reminderSnooze.remindAt, oldest))
}

/** Xét nhắc việc vào đầu mỗi phút. Trả về hàm để dừng, chờ gửi nốt lượt đang dở. */
export function startReminders(db: Database, push: PushSender) {
  let timer: NodeJS.Timeout
  let stopped = false

  const run = async () => {
    try {
      await sendDueReminders(db, push)
      if (new Date().getMinutes() === 0) await forgetOldReminders(db)
    } catch (error) {
      console.error('Chưa xét được nhắc việc:', error)
    }
    if (!stopped) timer = setTimeout(next, MINUTE_MS - (Date.now() % MINUTE_MS))
  }
  let running = run()
  function next() {
    running = run()
  }

  return () => {
    stopped = true
    clearTimeout(timer)
    return running
  }
}
