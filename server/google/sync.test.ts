import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GoogleCalendarStatus } from '../../shared/google-calendar.ts'
import { createApp } from '../app.ts'
import { createAuth } from '../auth.ts'
import { openLocalDatabase, type Database } from '../db/client.ts'
import { googleCalendar, idea, pushSubscription, storageLimit, type task, user } from '../db/schema.ts'
import type { PushTarget } from '../push.ts'
import { sendDueReminders } from '../reminders.ts'
import { createGoogleClient } from './client.ts'
import { LOCAL_KEYS, readEvent, writeEvent, type LocalFields } from './event.ts'
import { createFakeGoogle } from './fake-google.ts'
import { createCalendarSync } from './sync.ts'

type Task = typeof task.$inferSelect

const appUrl = 'http://localhost:5173'
const timeZone = 'Asia/Ho_Chi_Minh'
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)

let db: Database
let close: () => Promise<void>
let google: ReturnType<typeof createFakeGoogle>
let app: ReturnType<typeof createApp>
let count = 0

beforeAll(async () => {
  const local = await openLocalDatabase()
  db = local.db
  close = local.close
}, 30_000)
afterAll(() => close())

beforeEach(() => {
  google = createFakeGoogle()
  const secret = 'chuoi-bi-mat-chi-dung-trong-test-0123456789'
  const auth = createAuth(db, { appUrl, secret, sendMail: async () => {} })
  const client = createGoogleClient({
    clientId: 'id',
    clientSecret: 'secret',
    redirectUri: `${appUrl}/api/google-calendar/callback`,
    fetch: google.fetch,
  })
  const push = { publicKey: '', send: async () => true }
  const alarms = { set: async () => true, cancel: async () => {} }
  app = createApp(db, auth, appUrl, push, alarms, async () => {}, undefined, createCalendarSync(db, client, secret))
})

async function signUp() {
  const cookies = new Map<string, string>()
  const request = async (method: string, path: string, body?: unknown) => {
    const response = await app.request(`${appUrl}/api${path}`, {
      method,
      headers: { cookie: [...cookies.values()].join('; '), origin: appUrl, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    for (const item of response.headers.getSetCookie()) {
      cookies.set(item.split('=')[0], item.split(';')[0])
    }
    return response
  }
  await request('POST', '/auth/sign-up/email', {
    name: 'An',
    email: `google${++count}@example.com`,
    password: 'mat-khau-dai',
  })

  const sync = async () =>
    (await (await request('POST', '/google-calendar/sync')).json()) as GoogleCalendarStatus
  const connect = async (query: Record<string, string> = {}) => {
    const opened = await request('POST', '/google-calendar/connect', { timeZone })
    const { url } = (await opened.json()) as { url: string }
    const state = new URL(url).searchParams.get('state')!
    const params = new URLSearchParams({ code: 'code', state, ...query })
    const response = await request('GET', `/google-calendar/callback?${params}`)
    await sync()
    return response.headers.get('location')
  }
  const add = async (changes: Partial<Task> = {}) => {
    const input = { id: `g${++count}`, title: 'Họp nhóm', date: day(1), time: '08:30', done: false }
    const task = { ...input, organizationId: null, assigneeId: null, ...changes }
    expect((await request('POST', '/tasks', task)).status).toBe(201)
    return task.id
  }
  const tasks = async () => (await (await request('GET', '/tasks')).json()) as Task[]
  return { request, sync, connect, add, tasks }
}

const calendar = () => [...google.calendars.entries()].at(-1)!
const events = () => [...calendar()[1].values()].filter((event) => event.status !== 'cancelled')
/** Sửa thẳng trên Google Calendar. */
const edit = (id: string, changes: Parameters<typeof google.write>[2]) =>
  google.write(calendar()[0], id, changes)

describe('kết nối Google Calendar', () => {
  it('tạo lịch riêng, đưa việc cá nhân lên và không gửi lại khi không có gì đổi', async () => {
    const an = await signUp()
    await an.add()
    await an.add({ title: 'Cả ngày', time: null })
    await an.add({ title: 'Đã lâu', date: day(-60) })
    expect(await an.connect()).toBe(`${appUrl}/?google=connected`)

    expect(events()).toMatchObject([
      { summary: 'Họp nhóm', start: { dateTime: `${day(1)}T08:30:00+07:00` } },
      { summary: 'Cả ngày', start: { date: day(1) }, end: { date: day(2) } },
    ])
    google.writes.length = 0
    expect(await an.sync()).toMatchObject({ connected: true, email: 'vanh@gmail.com', error: null })
    expect(google.writes).toEqual([])
    expect(await an.tasks()).toHaveLength(3)
    // Token trong database phải là bản đã mã hóa.
    expect((await db.select().from(googleCalendar)).at(-1)?.refreshToken).not.toContain('refresh')
  })

  it('từ chối link có state lạ, và báo khi người dùng không cho quyền lịch', async () => {
    const an = await signUp()
    expect(await an.connect({ state: 'la' })).toBe(`${appUrl}/?google=failed`)
    expect(await an.connect({ error: 'access_denied' })).toBe(`${appUrl}/?google=denied`)
    google.scope = 'openid email'
    expect(await an.connect()).toBe(`${appUrl}/?google=denied`)
    expect(google.calendars.size).toBe(0)
  })

  it('ngắt rồi nối lại thì dùng lịch cũ; tài khoản khác thì tạo lịch mới', async () => {
    const an = await signUp()
    const id = await an.add()
    await an.connect()
    await an.request('DELETE', '/google-calendar')
    await an.request('PATCH', `/tasks/${id}`, { title: 'Đổi lúc ngắt' })
    expect((await an.sync()).connected).toBe(false)
    expect(events()[0].summary).toBe('Họp nhóm')

    await an.connect()
    expect(google.calendars.size).toBe(1)
    expect(events().map((event) => event.summary)).toEqual(['Đổi lúc ngắt'])

    google.account = { sub: 'google-2', email: 'khac@gmail.com' }
    await an.connect()
    expect(google.calendars.size).toBe(2)
    expect(events()).toHaveLength(1)
  })

  it('mất quyền hoặc lịch bị xóa thì dừng, không xóa việc nào', async () => {
    const an = await signUp()
    await an.add()
    await an.connect()
    google.calendars.clear()
    expect(await an.sync()).toMatchObject({ connected: false, error: 'calendar_deleted' })
    expect(await an.tasks()).toHaveLength(1)

    await an.connect()
    expect(events()).toHaveLength(1)
    google.revoked = true
    vi.useFakeTimers({ now: Date.now() + 2 * 3_600_000, toFake: ['Date'] })
    expect(await an.sync()).toMatchObject({ connected: false, error: 'expired' })
    vi.useRealTimers()
    expect(await an.tasks()).toHaveLength(1)
  })
})

describe('xóa tài khoản', () => {
  it('thu hồi quyền ở Google và xóa dữ liệu kết nối', async () => {
    const an = await signUp()
    await an.add()
    await an.connect()
    const before = await db.$count(googleCalendar)
    const removed = await an.request('POST', '/account/delete', { password: 'mat-khau-dai' })
    expect(removed.status).toBe(204)
    expect(google.revokedTokens).toHaveLength(1)
    expect(await db.$count(googleCalendar)).toBe(before - 1)
    // Lịch là của người dùng, app không tự xóa.
    expect(events()).toHaveLength(1)
  })
})

describe('đồng bộ hai chiều', () => {
  it('sửa, tick, xóa ở app thì Google đổi theo', async () => {
    const an = await signUp()
    const id = await an.add()
    await an.connect()
    await an.request('PATCH', `/tasks/${id}`, { done: true, time: null })
    await an.sync()
    expect(events()).toMatchObject([{ summary: '✓ Họp nhóm', start: { date: day(1) } }])
    await an.request('DELETE', `/tasks/${id}`)
    await an.sync()
    expect(events()).toEqual([])
  })

  it('thêm, sửa, tick, xóa ở Google thì app đổi theo và giữ phần chỉ có trong app', async () => {
    const an = await signUp()
    const id = await an.add({ priority: 'high', label: 'work' })
    await an.connect()
    const [{ id: eventId }] = events()
    edit(eventId, {
      summary: '✓ Họp cả lớp',
      description: 'Mang <b>vở</b><br>và bút',
      start: { dateTime: `${day(2)}T09:00:00` },
      end: { dateTime: `${day(2)}T11:00:00` },
    })
    edit('evmoi', { summary: 'Từ Google', start: { date: day(3) } })
    await an.sync()
    expect(await an.tasks()).toMatchObject([
      { id, title: 'Họp cả lớp', done: true, date: day(2), time: '09:00', note: 'Mang vở\nvà bút', priority: 'high', label: 'work' },
      { title: 'Từ Google', date: day(3), time: null, organizationId: null },
    ])

    // Dời giờ trong app thì vẫn giữ độ dài hai tiếng đã đặt ở Google, và không đụng tới mô tả.
    await an.request('PATCH', `/tasks/${id}`, { time: '14:00' })
    await an.sync()
    expect(events()[0]).toMatchObject({
      end: { dateTime: `${day(2)}T16:00:00+07:00` },
      description: 'Mang <b>vở</b><br>và bút',
    })

    edit(eventId, { status: 'cancelled' })
    await an.sync()
    expect((await an.tasks()).map((task) => task.title)).toEqual(['Từ Google'])
  })

  it('lịch thi lên Google kèm phòng, số báo danh và đúng thời gian làm bài', async () => {
    const an = await signUp()
    const exam = { duration: 90, room: 'A101', seat: '27' }
    const id = await an.add({ title: 'Thi Giải tích', exam })
    await an.connect()
    expect(events()).toMatchObject([
      {
        summary: 'Thi Giải tích',
        location: 'Phòng A101, SBD 27',
        end: { dateTime: `${day(1)}T10:00:00+07:00` },
      },
    ])
    await an.request('PATCH', `/tasks/${id}`, { exam: { ...exam, room: 'B2', duration: 120 } })
    await an.sync()
    expect(events()).toMatchObject([
      { location: 'Phòng B2, SBD 27', end: { dateTime: `${day(1)}T10:30:00+07:00` } },
    ])

    // Dời giờ thi ở Google thì phần riêng của kỳ thi vẫn còn.
    edit(events()[0].id, { start: { dateTime: `${day(2)}T13:00:00` } })
    await an.sync()
    expect(await an.tasks()).toMatchObject([{ id, date: day(2), time: '13:00', exam: { room: 'B2', duration: 120 } }])
  })

  it('việc thêm từ Google cũng được nhắc qua push', async () => {
    const an = await signUp()
    await an.connect()
    edit('evmoi', { summary: 'Từ Google', start: { date: day(0) } })
    await an.sync()
    const base64 = (bytes: number) => Buffer.alloc(bytes, 1).toString('base64url')
    const { status } = await an.request('PUT', '/push/subscription', {
      endpoint: `https://fcm.googleapis.com/${count}`,
      keys: { p256dh: base64(65), auth: base64(16) },
      timeZone,
    })
    expect(status).toBe(204)
    await an.request('POST', '/reminders', { id: `slot-${count}`, time: '12:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: true })
    const noon = new Date(`${day(0)}T12:00:00+07:00`)
    await db.update(pushSubscription).set({ checkedAt: new Date(noon.getTime() - 60_000) })
    const bodies: string[] = []
    const send = async (_target: PushTarget, notice: { body: string }) => Boolean(bodies.push(notice.body))
    await sendDueReminders(db, { publicKey: '', send }, noon)
    expect(bodies).toEqual(['Từ Google'])
  })

  it('hai bên cùng đổi: khác trường thì giữ cả hai, cùng trường thì giữ bên app', async () => {
    const an = await signUp()
    const id = await an.add()
    await an.connect()
    const [{ id: eventId }] = events()
    await an.request('PATCH', `/tasks/${id}`, { title: 'Tên ở app' })
    edit(eventId, { summary: 'Tên ở Google', start: { date: day(5) } })
    await an.sync()
    expect(await an.tasks()).toMatchObject([{ title: 'Tên ở app', date: day(5), time: null }])
    expect(events()).toMatchObject([{ summary: 'Tên ở app', start: { date: day(5) } }])

    await an.request('PATCH', `/tasks/${id}`, { title: 'Sửa tiếp' })
    edit(eventId, { status: 'cancelled' })
    await an.sync()
    expect(events().map((event) => event.summary)).toEqual(['Sửa tiếp'])
  })

  it('sync token hết hạn thì tải lại từ đầu mà không nhân đôi việc', async () => {
    const an = await signUp()
    await an.add()
    await an.connect()
    edit('evmoi', { summary: 'Từ Google', start: { date: day(3) } })
    google.minSyncVersion = 1000
    expect((await an.sync()).error).toBeNull()
    google.minSyncVersion = 0
    await an.sync()
    expect(await an.tasks()).toHaveLength(2)
    expect(events()).toHaveLength(2)
  })
})

describe('việc lặp lại', () => {
  const createSeries = async () => {
    const an = await signUp()
    const series = await an.add({ title: 'Học từ mới', repeat: 'daily' })
    await an.connect()
    return { an, series, eventId: events()[0].id }
  }
  const occurrence = (seriesId: string, offset: number, changes: Partial<Task> = {}) => ({
    title: 'Học từ mới',
    date: day(offset),
    seriesId,
    seriesDate: day(offset),
    ...changes,
  })
  const instanceId = (eventId: string, offset: number) => `${eventId}_${day(offset).replaceAll('-', '')}`

  it('tick và xóa riêng một lần ở app thì chỉ đổi đúng lần đó ở Google', async () => {
    const { an, series, eventId } = await createSeries()
    expect(events()).toMatchObject([{ recurrence: ['RRULE:FREQ=DAILY'] }])
    await an.add(occurrence(series, 2, { done: true }))
    const removed = await an.add(occurrence(series, 3, { cancelled: true }))
    await an.sync()
    const stored = calendar()[1]
    expect(stored.get(instanceId(eventId, 2))).toMatchObject({ summary: '✓ Học từ mới', status: 'confirmed' })
    expect(stored.get(instanceId(eventId, 3))?.status).toBe('cancelled')

    await an.request('PATCH', `/tasks/${removed}`, { cancelled: false })
    await an.sync()
    expect(stored.get(instanceId(eventId, 3))?.status).toBe('confirmed')
    expect(events()).toHaveLength(3)
  })

  it('dừng chuỗi ở app thì Google dừng theo và không còn lần nào sau đó', async () => {
    const { an, series, eventId } = await createSeries()
    await an.add(occurrence(series, 5))
    await an.sync()
    await an.request('POST', `/tasks/${series}/split`, { date: day(3), next: null })
    await an.sync()
    const until = `${day(2).replaceAll('-', '')}T165900Z`
    expect(events()).toMatchObject([{ id: eventId, recurrence: [`RRULE:FREQ=DAILY;UNTIL=${until}`] }])
  })

  it('đổi từ một lần trở đi thì các lần đã tick sau đó chuyển sang chuỗi mới', async () => {
    const { an, series, eventId } = await createSeries()
    await an.add(occurrence(series, 4, { done: true }))
    await an.sync()
    const next = { id: 'chuoi-moi', title: 'Học kỹ hơn', date: day(3), time: '20:00', done: false, organizationId: null, assigneeId: null, repeat: 'daily' }
    await an.request('POST', `/tasks/${series}/split`, { date: day(3), next })
    await an.sync()
    const [, created] = events()
    expect(created).toMatchObject({ summary: 'Học kỹ hơn', recurrence: ['RRULE:FREQ=DAILY'] })
    expect(events().map((event) => event.id)).toEqual([eventId, created.id, instanceId(created.id, 4)])
  })

  it('dời, xóa một lần và cắt chuỗi ở Google thì app đổi theo', async () => {
    const { an, series, eventId } = await createSeries()
    edit(instanceId(eventId, 2), { start: { dateTime: `${day(2)}T21:00:00` } })
    edit(instanceId(eventId, 3), { status: 'cancelled' })
    await an.sync()
    expect(await an.tasks()).toMatchObject([
      { id: series, repeat: 'daily' },
      { seriesId: series, seriesDate: day(2), time: '21:00', cancelled: false },
      { seriesId: series, seriesDate: day(3), cancelled: true },
    ])
    google.writes.length = 0
    await an.sync()
    expect(google.writes).toEqual([])

    const until = `${day(1).replaceAll('-', '')}T165959Z`
    edit(eventId, { recurrence: [`RRULE:FREQ=DAILY;UNTIL=${until}`] })
    await an.sync()
    expect(await an.tasks()).toMatchObject([{ id: series, repeatUntil: day(1) }])
  })

  it('đổi giờ cả chuỗi ở Google thì lần đã tick không mất', async () => {
    const { an, series, eventId } = await createSeries()
    await an.add(occurrence(series, 2, { done: true }))
    await an.sync()
    edit(instanceId(eventId, 2), { status: 'cancelled' })
    edit(eventId, { start: { dateTime: `${day(1)}T10:00:00` } })
    await an.sync()
    expect(await an.tasks()).toMatchObject([
      { id: series, time: '10:00' },
      { seriesDate: day(2), done: true, cancelled: false },
    ])
  })

  it('xóa cả chuỗi ở Google thì giữ lần đã xong trong app và không đưa lên lại', async () => {
    const { an, series, eventId } = await createSeries()
    const done = await an.add(occurrence(series, 2, { done: true }))
    await an.sync()
    edit(eventId, { status: 'cancelled' })
    edit(instanceId(eventId, 2), { status: 'cancelled' })
    google.writes.length = 0
    await an.sync()
    await an.sync()
    expect(await an.tasks()).toMatchObject([{ id: done, done: true, seriesId: null }])
    expect(google.writes).toEqual([])
  })

  it('kiểu lặp lại app chưa có thì báo tên, không tạo việc sai', async () => {
    const an = await signUp()
    await an.connect()
    edit('evla', { summary: 'Tập gym', start: { date: day(1) }, recurrence: ['RRULE:FREQ=WEEKLY;INTERVAL=2'] })
    expect((await an.sync()).unsupported).toEqual(['Tập gym'])
    expect(await an.tasks()).toEqual([])
    edit('evla', { recurrence: ['RRULE:FREQ=DAILY;COUNT=3'] })
    expect((await an.sync()).unsupported).toEqual([])
    expect(await an.tasks()).toMatchObject([{ title: 'Tập gym', repeat: 'daily', repeatUntil: day(3) }])
  })
})

describe('đổi giữa việc và sự kiện', () => {
  const fields: LocalFields = {
    title: 'Nộp tiền nhà',
    date: '2026-12-31',
    time: '23:45',
    note: 'a < b',
    done: false,
    repeat: 'monthly',
    repeatUntil: '2027-06-30',
    cancelled: false,
    seriesId: null,
    place: '',
    duration: null,
  }

  it('viết rồi đọc lại thì không mất gì, kể cả ngày 31 hằng tháng và sự kiện qua nửa đêm', () => {
    const gym = { ...fields, date: '2026-12-28', repeat: 'weekly:1,3,5' as const }
    const inputs = [fields, { ...fields, time: null }, gym, { ...gym, time: null }]
    for (const input of inputs) {
      const event = writeEvent(input, LOCAL_KEYS, { timeZone, minutes: 30 })
      const { start, end, ...rest } = event as { start: { dateTime?: string }; end: { dateTime?: string } }
      const withOffset = (value: { dateTime?: string }) =>
        value.dateTime ? { dateTime: `${value.dateTime}+07:00` } : value
      const read = readEvent({ id: 'x', ...rest, start: withOffset(start), end: withOffset(end) }, timeZone)
      expect(read).toMatchObject({ minutes: 30, unsupported: false })
      expect(input).toMatchObject(read.fields)
    }
  })

  it('đọc được chuỗi nhiều thứ trong tuần tạo ở Google, đếm đúng số lần', () => {
    const read = (rule: string, date = '2026-12-28') =>
      readEvent({ id: 'x', start: { date }, recurrence: [`RRULE:FREQ=WEEKLY;${rule}`] }, timeZone)
    expect(read('BYDAY=FR,MO,WE;COUNT=5').fields).toMatchObject({
      repeat: 'weekly:1,3,5',
      repeatUntil: '2027-01-06',
    })
    // Bắt đầu lệch thứ thì Google vẫn tính ngày đó là một lần, app thì không.
    expect(read('BYDAY=MO,WE,FR', '2026-12-29').unsupported).toBe(true)
  })

  it('quy về giờ của người dùng khi sự kiện ở múi giờ khác', () => {
    const start = { dateTime: '2026-12-25T20:00:00Z' }
    expect(readEvent({ id: 'x', start, end: start }, timeZone).fields).toMatchObject({
      title: '(Không có tiêu đề)',
      date: '2026-12-26',
      time: '03:00',
    })
  })
})

it('hết dung lượng thì tạm dừng, có chỗ lại thì nhận đủ sự kiện', async () => {
  const an = await signUp()
  await an.connect()
  const email = `google${count}@example.com`
  const [{ id: userId }] = await db.select().from(user).where(eq(user.email, email))
  await db.insert(storageLimit).values({ userId, megabytes: 1 })
  const heavy = { id: 'nang', userId, title: 'Nặng', note: 'a'.repeat(4 * 1024 * 1024) }
  await db.insert(idea).values(heavy)
  edit('tu-google', {
    summary: 'Đi khám',
    start: { date: day(1) },
    end: { date: day(2) },
  })

  expect(await an.sync()).toMatchObject({ connected: true, error: 'storage_full' })
  expect(await an.tasks()).toEqual([])

  await an.request('DELETE', '/ideas/nang')
  expect(await an.sync()).toMatchObject({ error: null })
  expect(await an.tasks()).toMatchObject([{ title: 'Đi khám' }])
})
