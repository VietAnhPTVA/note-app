import { randomUUID } from 'node:crypto'
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto'
import { and, eq, gt, isNotNull, or } from 'drizzle-orm'
import type { GoogleCalendarStatus, SyncError } from '../../shared/google-calendar.ts'
import type { Database } from '../db/client.ts'
import { googleCalendar, googleEvent, task } from '../db/schema.ts'
import { createQuota, rowBytes, StorageFullError } from '../quota.ts'
import { newTaskHistory, taskHistory } from '../task-history.ts'
import { GoogleError, isGone, type CalendarApi, type GoogleClient } from './client.ts'
import {
  DEFAULT_MINUTES,
  getOriginalDate,
  readEvent,
  shiftDate,
  LOCAL_KEYS,
  SYNCED_KEYS,
  toLocal,
  writeEvent,
  type GoogleEvent,
  type LocalFields,
  type SyncedFields,
} from './event.ts'

type TaskRow = typeof task.$inferSelect
type Connection = typeof googleCalendar.$inferSelect
type Link = typeof googleEvent.$inferSelect

interface Context {
  connection: Connection
  api: CalendarApi
}

const CALENDAR_NAME = 'BusyBamboo'
/** Lần đầu nối thì đưa lên cả việc của chừng này ngày trước. */
const PAST_DAYS = 30
/** Gom các lần sửa liền nhau thành một lần đồng bộ. */
const SCHEDULE_MS = 1500
const TOKEN_MARGIN_MS = 60_000
/** Gắn id việc vào sự kiện, để sự kiện vừa tạo mà chưa kịp ghi lại thì lần sau vẫn nhận ra. */
const TASK_ID_KEY = 'noteTaskId'
/** Đầu id của những việc cố ý không có sự kiện. Id thật của Google không có dấu gạch ngang. */
const PLACEHOLDER = 'none-'

class CalendarDeletedError extends Error {}

const pickLocal = (row: TaskRow): LocalFields => ({
  title: row.title,
  date: row.date,
  time: row.time,
  note: row.note,
  done: row.done,
  repeat: row.repeat,
  repeatUntil: row.repeatUntil,
  cancelled: row.cancelled,
  seriesId: row.seriesId,
  place: [row.exam?.room && `Phòng ${row.exam.room}`, row.exam?.seat && `SBD ${row.exam.seat}`]
    .filter(Boolean)
    .join(', '),
  duration: row.exam?.duration ?? null,
})

const changedKeys = (from: SyncedFields, to: SyncedFields) =>
  SYNCED_KEYS.filter((key) => from[key] !== to[key])

const changedLocalKeys = (from: LocalFields, to: LocalFields) =>
  LOCAL_KEYS.filter((key) => from[key] !== to[key])

const pickKeys = (fields: SyncedFields, keys: readonly (keyof SyncedFields)[]) =>
  Object.fromEntries(keys.map((key) => [key, fields[key]])) as Partial<SyncedFields>

/**
 * Đồng bộ hai chiều giữa việc cá nhân và lịch "BusyBamboo" trên Google.
 *
 * Mỗi việc nhớ trạng thái hai bên ở lần trước (`googleEvent`). So với trạng thái đó thì biết bên nào
 * vừa đổi, đến từng trường. Cùng một trường mà hai bên cùng đổi thì giữ bên app.
 */
export function createCalendarSync(db: Database, google: GoogleClient, secret: string) {
  const quota = createQuota(db)
  const queues = new Map<string, Promise<void>>()
  const timers = new Map<string, NodeJS.Timeout>()
  const accessTokens = new Map<string, { value: string; expiresAt: number }>()

  const isOwn = (userId: string) => eq(googleCalendar.userId, userId)
  const isLink = (link: Pick<Link, 'userId' | 'eventId'>) =>
    and(eq(googleEvent.userId, link.userId), eq(googleEvent.eventId, link.eventId))
  const isTask = (userId: string, id: string) => and(eq(task.id, id), eq(task.userId, userId))

  const findConnection = async (userId: string) => {
    const [connection] = await db.select().from(googleCalendar).where(isOwn(userId))
    return connection
  }
  const findTask = async (userId: string, id: string) => {
    const [row] = await db.select().from(task).where(isTask(userId, id))
    return row
  }
  const findLink = async (userId: string, by: { eventId: string } | { taskId: string }) => {
    const [link] = await db
      .select()
      .from(googleEvent)
      .where(
        and(
          eq(googleEvent.userId, userId),
          'eventId' in by ? eq(googleEvent.eventId, by.eventId) : eq(googleEvent.taskId, by.taskId),
        ),
      )
    return link
  }
  const dropLink = (link: Pick<Link, 'userId' | 'eventId'>) => db.delete(googleEvent).where(isLink(link))

  const saveLink = async (link: typeof googleEvent.$inferInsert) => {
    const { userId, eventId, taskId } = link
    // Một việc chỉ nối với một sự kiện, một sự kiện chỉ nối với một việc.
    await db
      .delete(googleEvent)
      .where(
        and(
          eq(googleEvent.userId, userId),
          or(eq(googleEvent.eventId, eventId), taskId ? eq(googleEvent.taskId, taskId) : undefined),
        ),
      )
    await db.insert(googleEvent).values(link)
  }

  const getAccessToken = async ({ userId, refreshToken }: Connection) => {
    const cached = accessTokens.get(userId)
    if (cached && cached.expiresAt > Date.now()) return cached.value
    const token = await symmetricDecrypt({ key: secret, data: refreshToken ?? '' }).catch(() => {
      // Đổi BETTER_AUTH_SECRET thì token cũ không đọc được nữa.
      throw new GoogleError(400, 'invalid_grant')
    })
    const { accessToken, expiresIn } = await google.refresh(token)
    accessTokens.set(userId, {
      value: accessToken,
      expiresAt: Date.now() + expiresIn * 1000 - TOKEN_MARGIN_MS,
    })
    return accessToken
  }

  /* Google về app */

  const listChanges = async ({ connection, api }: Context) => {
    const list = async (syncToken: string | null) => {
      const events: GoogleEvent[] = []
      let pageToken: string | undefined
      for (;;) {
        const page = await api.listEvents(connection.calendarId, {
          maxResults: '250',
          showDeleted: 'true',
          ...(syncToken && { syncToken }),
          ...(pageToken && { pageToken }),
        })
        events.push(...(page.items ?? []))
        if (!page.nextPageToken) return { events, syncToken: page.nextSyncToken ?? null }
        pageToken = page.nextPageToken
      }
    }

    try {
      return await list(connection.syncToken).catch((error: unknown) => {
        // Google hủy sync token cũ thì tải lại từ đầu. So với lần trước nên không bị trùng.
        const isExpired = error instanceof GoogleError && error.status === 410
        if (isExpired && connection.syncToken) return list(null)
        throw error
      })
    } catch (error) {
      if (isGone(error)) throw new CalendarDeletedError()
      throw error
    }
  }

  /**
   * Chuỗi không còn ở Google thì bỏ các lần chưa xong. Lần đã xong là lịch sử nên giữ lại trong app
   * thành việc lẻ, nhưng không đưa lên Google lần nữa.
   */
  const closeSeries = async (userId: string, seriesId: string) => {
    const isInSeries = and(eq(task.userId, userId), eq(task.seriesId, seriesId))
    await db.delete(task).where(and(isInSeries, eq(task.done, false)))
    const kept = await db.update(task).set({ seriesId: null }).where(isInSeries).returning()
    for (const row of kept) {
      const local = pickLocal(row)
      const eventId = `${PLACEHOLDER}${row.id}`
      await saveLink({ userId, eventId, taskId: row.id, minutes: DEFAULT_MINUTES, local, remote: local })
    }
  }

  /** Sự kiện bị xóa ở Google thì xóa việc, trừ khi việc vừa được sửa trong app. */
  const removeTask = async (link: Link, row: TaskRow) => {
    if (changedLocalKeys(link.local, pickLocal(row)).length === 0) {
      if (row.repeat) await closeSeries(link.userId, row.id)
      await db.delete(task).where(isTask(link.userId, row.id))
    }
    await dropLink(link)
  }

  const mergeTask = async (link: Link, row: TaskRow, event: ReturnType<typeof readEvent>) => {
    const { minutes, unsupported } = event
    // Kiểu lặp lại không hiểu được thì giữ kiểu đang có trong app.
    const remote = unsupported
      ? { ...event.fields, repeat: link.remote.repeat, repeatUntil: link.remote.repeatUntil }
      : event.fields
    const keys = changedKeys(link.remote, remote)
    const accepted = keys.filter((key) => row[key] === link.local[key])
    if (accepted.length > 0) {
      const changes = pickKeys(remote, accepted)
      await db
        .update(task)
        .set({ ...changes, ...taskHistory(changes) })
        .where(isTask(link.userId, row.id))
    }
    if (row.repeat && accepted.includes('repeat') && !remote.repeat) {
      await closeSeries(link.userId, row.id)
    } else if (row.repeat && accepted.includes('repeatUntil') && remote.repeatUntil) {
      // Google cắt chuỗi: bỏ các lần sau đó, lần đã xong thì giữ.
      await db
        .delete(task)
        .where(
          and(
            eq(task.seriesId, row.id),
            eq(task.done, false),
            gt(task.seriesDate, remote.repeatUntil),
          ),
        )
    }
    await db
      .update(googleEvent)
      .set({ local: { ...link.local, ...pickKeys(remote, keys) }, remote, minutes, unsupported })
      .where(isLink(link))
  }

  const importTask = async (
    { connection: { userId } }: Context,
    event: GoogleEvent,
    { fields, minutes, unsupported }: ReturnType<typeof readEvent>,
    series?: { row: TaskRow; date: string },
  ) => {
    const local = { ...fields, seriesId: series?.row.id ?? null, place: '', duration: null }
    const link = { userId, eventId: event.id, minutes, remote: fields, unsupported }
    // Hết chỗ thì dừng tại đây. Sync token chưa được lưu nên lần sau tự thử lại từ sự kiện này.
    await quota.requireRoom({ userId }, rowBytes(fields), 'new')
    if (unsupported) {
      return saveLink({ ...link, taskId: null, local })
    }

    // Việc đã có trong app mà chưa nối: lần lặp vừa tick, hoặc sự kiện app vừa tạo xong thì mất mạng.
    const createdFrom = event.extendedProperties?.private?.[TASK_ID_KEY]
    const [existing] = series
      ? await db
          .select()
          .from(task)
          .where(and(eq(task.seriesId, series.row.id), eq(task.seriesDate, series.date)))
      : createdFrom
        ? await db.select().from(task).where(isTask(userId, createdFrom))
        : []
    // Sự kiện nhân bản ở Google mang theo id của việc gốc, việc gốc đã nối rồi thì đây là việc mới.
    if (existing && (series || !(await findLink(userId, { taskId: existing.id })))) {
      return saveLink({ ...link, taskId: existing.id, local })
    }

    const id = randomUUID()
    await db.insert(task).values({
      ...(series && {
        priority: series.row.priority,
        leadMinutes: series.row.leadMinutes,
        label: series.row.label,
        courseId: series.row.courseId,
        steps: series.row.steps.map((step) => ({ ...step, done: false })),
        seriesDate: series.date,
      }),
      ...fields,
      ...newTaskHistory({ ...fields, seriesDate: series?.date }),
      seriesId: local.seriesId,
      id,
      userId,
    })
    return saveLink({ ...link, taskId: id, local })
  }

  /** `rescheduled` gom các chuỗi vừa đổi giờ: Google hủy hết lần lặp cũ của chúng để tạo lại. */
  const pullEvent = async (context: Context, event: GoogleEvent, rescheduled: Set<string>) => {
    const { userId, timeZone } = context.connection
    const link = await findLink(userId, { eventId: event.id })
    const row = link?.taskId ? await findTask(userId, link.taskId) : undefined
    // Việc đã xóa trong app: bước đưa lên Google sẽ xóa sự kiện.
    if (link?.taskId && !row) return
    const isCancelled = event.status === 'cancelled'

    if (event.recurringEventId) {
      if (isCancelled && rescheduled.has(event.recurringEventId)) {
        if (link) await dropLink(link)
        return
      }
      const parent = await findLink(userId, { eventId: event.recurringEventId })
      const series = parent?.taskId ? await findTask(userId, parent.taskId) : undefined
      const date = getOriginalDate(event, timeZone)
      if (!series?.repeat || !date) return

      // Lần lặp đã hủy có thể chỉ còn id, nên lấy phần còn lại từ lần trước hoặc từ chuỗi.
      const read = isCancelled
        ? {
            fields: {
              ...(link?.remote ?? { ...pickLocal(series), date, repeat: null, repeatUntil: null }),
              cancelled: true,
            },
            minutes: link?.minutes ?? DEFAULT_MINUTES,
            unsupported: false,
          }
        : readEvent(event, timeZone)
      if (link && row) await mergeTask(link, row, read)
      else await importTask(context, event, read, { row: series, date })
      return
    }

    if (isCancelled) {
      if (link && row) await removeTask(link, row)
      else if (link) await dropLink(link)
      return
    }
    const read = readEvent(event, timeZone)
    if (link && row) {
      const isMoved = read.fields.date !== link.remote.date || read.fields.time !== link.remote.time
      if (row.repeat && isMoved) rescheduled.add(event.id)
      await mergeTask(link, row, read)
    } else {
      await importTask(context, event, read)
    }
  }

  const pull = async (context: Context) => {
    const { events, syncToken } = await listChanges(context)
    const rescheduled = new Set<string>()
    // Chuỗi trước, để các lần lặp có chỗ trỏ về.
    const ordered = events.toSorted(
      (a, b) => Number(Boolean(a.recurringEventId)) - Number(Boolean(b.recurringEventId)),
    )
    for (const event of ordered) await pullEvent(context, event, rescheduled)
    await db.update(googleCalendar).set({ syncToken }).where(isOwn(context.connection.userId))
  }

  /* App lên Google */

  const deleteEvent = async ({ connection, api }: Context, link: Link) => {
    if (!link.eventId.startsWith(PLACEHOLDER)) {
      await api.deleteEvent(connection.calendarId, link.eventId).catch((error: unknown) => {
        if (!isGone(error)) throw error
      })
    }
    await dropLink(link)
  }

  /** Sự kiện của một lần lặp. Google tự đặt id cho từng lần nên phải hỏi. */
  const findInstance = async (
    { connection, api }: Context,
    parentEventId: string,
    seriesDate: string,
  ) => {
    const { items = [] } = await api.listInstances(connection.calendarId, parentEventId, {
      showDeleted: 'true',
      timeMin: `${shiftDate(seriesDate, -1)}T00:00:00Z`,
      timeMax: `${shiftDate(seriesDate, 2)}T00:00:00Z`,
    })
    return items.find((item) => getOriginalDate(item, connection.timeZone) === seriesDate)
  }

  const createEvent = async (context: Context, row: TaskRow, links: Map<string | null, Link>) => {
    const { connection, api } = context
    const { userId, calendarId, timeZone } = connection
    const local = pickLocal(row)
    const options = { timeZone, minutes: local.duration ?? DEFAULT_MINUTES }
    const save = async (event: GoogleEvent) => {
      const remote = row.cancelled ? local : readEvent(event, timeZone).fields
      await saveLink({ userId, eventId: event.id, taskId: row.id, ...options, local, remote })
    }

    if (row.seriesId && row.seriesDate) {
      const parent = links.get(row.seriesId)
      if (!parent) return
      const instance = await findInstance(context, parent.eventId, row.seriesDate)
      if (instance) {
        return save(await api.patchEvent(calendarId, instance.id, writeEvent(local, LOCAL_KEYS, options)))
      }
      // Không còn lần lặp nào ở ngày này để hủy. Vẫn ghi lại để lần sau khỏi tìm.
      if (row.cancelled) return save({ id: `${PLACEHOLDER}${row.id}` })
    }
    const created = await api.insertEvent(calendarId, {
      ...writeEvent(local, LOCAL_KEYS, options),
      extendedProperties: { private: { [TASK_ID_KEY]: row.id } },
    })
    await save(created)
    links.set(row.id, (await findLink(userId, { taskId: row.id }))!)
  }

  const updateEvent = async (
    context: Context,
    row: TaskRow,
    link: Link,
    links: Map<string | null, Link>,
  ) => {
    const { connection, api } = context
    const local = pickLocal(row)
    const keys = changedLocalKeys(link.local, local)
    if (keys.length === 0) return
    const { calendarId, timeZone } = connection
    const recreate = async () => {
      await dropLink(link)
      await createEvent(context, row, links)
    }
    if (link.eventId.startsWith(PLACEHOLDER)) return recreate()

    const minutes = keys.includes('duration') ? (local.duration ?? DEFAULT_MINUTES) : link.minutes
    const changes = writeEvent(local, keys, { timeZone, minutes })
    const event = await api
      .patchEvent(calendarId, link.eventId, changes)
      .catch((error: unknown) => {
        if (isGone(error)) return null
        throw error
      })
    // Sự kiện bị xóa ở Google ngay lúc việc được sửa trong app: giữ bên app.
    if (!event) return recreate()
    const remote = row.cancelled
      ? { ...link.remote, cancelled: true }
      : readEvent(event, timeZone).fields
    await db.update(googleEvent).set({ local, remote, minutes }).where(isLink(link))
  }

  const push = async (context: Context) => {
    const { userId, since } = context.connection
    const rows = await db.select().from(task).where(eq(task.userId, userId)).orderBy(task.createdAt)
    const stored = await db.select().from(googleEvent).where(eq(googleEvent.userId, userId))
    const rowById = new Map(rows.map((row) => [row.id, row]))
    const links = new Map(stored.filter((link) => link.taskId).map((link) => [link.taskId, link]))

    for (const [taskId, link] of links) {
      const row = rowById.get(taskId ?? '')
      const isSameKind =
        row &&
        row.seriesId === link.local.seriesId &&
        (row.repeat === null) === (link.local.repeat === null)
      if (isSameKind) continue
      await deleteEvent(context, link)
      links.delete(taskId)
    }

    const isWanted = (row: TaskRow) => {
      if (row.repeat) return !row.repeatUntil || row.repeatUntil >= since
      if (row.seriesId) return row.date >= since
      return row.date >= since && !row.cancelled
    }
    // Chuỗi trước, vì lần lặp cần sự kiện của chuỗi.
    const ordered = rows.toSorted(
      (a, b) => Number(Boolean(a.seriesId)) - Number(Boolean(b.seriesId)),
    )
    let rejected: GoogleError | undefined
    for (const row of ordered) {
      const link = links.get(row.id)
      try {
        if (link) await updateEvent(context, row, link, links)
        else if (isWanted(row)) await createEvent(context, row, links)
      } catch (error) {
        // Google từ chối riêng việc này thì vẫn đưa các việc khác lên, rồi mới báo lỗi.
        if (!(error instanceof GoogleError) || error.status !== 400) throw error
        rejected = error
      }
    }
    if (rejected) throw rejected
  }

  /* Chạy */

  const setConnection = (userId: string, changes: Partial<Connection>) =>
    db.update(googleCalendar).set(changes).where(isOwn(userId))

  const stop = async (userId: string, error: SyncError | null) => {
    accessTokens.delete(userId)
    await setConnection(userId, { refreshToken: null, error })
  }

  const run = async (userId: string) => {
    const connection = await findConnection(userId)
    if (!connection?.refreshToken) return
    try {
      const context = { connection, api: google.openCalendar(await getAccessToken(connection)) }
      await pull(context)
      await push(context)
      await setConnection(userId, { syncedAt: new Date(), error: null })
    } catch (error) {
      if (error instanceof CalendarDeletedError) return stop(userId, 'calendar_deleted')
      if (error instanceof GoogleError && error.code === 'invalid_grant') return stop(userId, 'expired')
      if (error instanceof StorageFullError) {
        await setConnection(userId, { error: 'storage_full' })
        return
      }
      if (error instanceof GoogleError && error.status === 401) accessTokens.delete(userId)
      console.error('Chưa đồng bộ được Google Calendar:', error)
      await setConnection(userId, { error: 'failed' })
    }
  }

  /** Mỗi người chỉ chạy một việc một lúc, để không tạo trùng sự kiện. */
  const enqueue = <T>(userId: string, job: () => Promise<T>) => {
    const result = (queues.get(userId) ?? Promise.resolve()).then(job)
    const settled = result.then(
      () => undefined,
      () => undefined,
    )
    queues.set(userId, settled)
    void settled.then(() => {
      if (queues.get(userId) === settled) queues.delete(userId)
    })
    return result
  }

  const sync = (userId: string) => enqueue(userId, () => run(userId))

  return {
    authUrl: google.authUrl,

    /** Nhận mã Google trả về. Trả về false khi người dùng không cho quyền lịch. */
    connect: (userId: string, input: { code: string; codeVerifier: string; timeZone: string }) =>
      enqueue(userId, async () => {
        const { accessToken, refreshToken, hasCalendarAccess, googleId, email } =
          await google.exchangeCode(input.code, input.codeVerifier)
        if (!hasCalendarAccess) return false
        if (!refreshToken || !googleId) throw new Error('Google không trả đủ thông tin kết nối')

        const api = google.openCalendar(accessToken)
        const { timeZone } = input
        const values = {
          googleId,
          email,
          timeZone,
          refreshToken: await symmetricEncrypt({ key: secret, data: refreshToken }),
          error: null,
        }
        accessTokens.delete(userId)

        // Nối lại đúng tài khoản cũ thì dùng tiếp lịch cũ, nếu lịch đó còn.
        const previous = await findConnection(userId)
        const canReuse =
          previous?.googleId === googleId &&
          (await api.getCalendar(previous.calendarId).then(
            () => true,
            (error: unknown) => {
              if (isGone(error)) return false
              throw error
            },
          ))
        if (canReuse) {
          await setConnection(userId, values)
          return true
        }

        const { id: calendarId } = await api.createCalendar(CALENDAR_NAME, timeZone)
        const since = shiftDate(toLocal(new Date(), timeZone).date, -PAST_DAYS)
        await db.transaction(async (tx) => {
          await tx.delete(googleCalendar).where(isOwn(userId))
          await tx.insert(googleCalendar).values({ ...values, userId, calendarId, since })
        })
        return true
      }),

    disconnect: (userId: string) =>
      enqueue(userId, async () => {
        const connection = await findConnection(userId)
        if (!connection) return
        await stop(userId, null)
        if (!connection.refreshToken) return
        await symmetricDecrypt({ key: secret, data: connection.refreshToken })
          .then(google.revoke)
          .catch((error: unknown) => console.error('Chưa thu hồi được quyền ở Google:', error))
      }),

    status: async (userId: string): Promise<GoogleCalendarStatus> => {
      const connection = await findConnection(userId)
      const unsupported = await db
        .select({ remote: googleEvent.remote })
        .from(googleEvent)
        .where(and(eq(googleEvent.userId, userId), eq(googleEvent.unsupported, true)))
      return {
        configured: true,
        connected: Boolean(connection?.refreshToken),
        email: connection?.email ?? null,
        syncedAt: connection?.syncedAt?.toISOString() ?? null,
        error: connection?.error ?? null,
        unsupported: unsupported.map(({ remote }) => remote.title),
      }
    },

    sync,

    schedule: (userId: string) => {
      clearTimeout(timers.get(userId))
      const timer = setTimeout(() => {
        timers.delete(userId)
        void sync(userId)
      }, SCHEDULE_MS)
      timers.set(userId, timer)
    },

    syncAll: async () => {
      const connected = await db
        .select({ userId: googleCalendar.userId })
        .from(googleCalendar)
        .where(isNotNull(googleCalendar.refreshToken))
      // Lần trước còn đang chạy thì bỏ qua, để mạng chậm không dồn thành hàng dài.
      const idle = connected.filter(({ userId }) => !queues.has(userId))
      await Promise.all(idle.map(({ userId }) => sync(userId)))
    },
  }
}

export type CalendarSync = ReturnType<typeof createCalendarSync>
