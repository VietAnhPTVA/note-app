import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { GROUP_TEMPLATES } from '../shared/group-templates.ts'
import { MAX_OWNED_ORGANIZATIONS } from '../shared/limits.ts'
import { CONTACT_EMAIL } from '../shared/public-pages.ts'
import { getAdminStats, getStatsDay, getUserPage } from './admin-stats.ts'
import { createApp } from './app.ts'
import { createAuth } from './auth.ts'
import { openLocalDatabase, type Database } from './db/client.ts'
import {
  appVisit,
  idea,
  invitation,
  organizationLink,
  session,
  storageLimit,
  task,
  user,
  vaultItem,
} from './db/schema.ts'
import type { Mail } from './mail.ts'
import { getTopic, type PushSender, type PushTarget } from './push.ts'
import { GRACE_MS, sendDueAlarms, startPomodoroAlarms } from './pomodoro.ts'
import { sendDueReminders } from './reminders.ts'

const appUrl = 'http://localhost:5173'
const adminEmail = 'admin@example.com'
const limits = { fileBytes: 1000, accountBytes: 3000, organizationBytes: 3000 }
const mails: Mail[] = []
let mailFails = false
const sendMail = async (mail: Mail) => {
  if (mailFails) throw new Error('Hết lượt gửi')
  mails.push(mail)
}
const pushes: { endpoint: string; title: string; body: string; tag: string }[] = []
const goneEndpoints = new Set<string>()
const failingEndpoints = new Set<string>()
const push: PushSender = {
  publicKey: 'khoa-cong-khai',
  send: async ({ endpoint }: PushTarget, notice) => {
    if (goneEndpoints.has(endpoint)) return false
    if (failingEndpoints.has(endpoint)) throw new Error('Mất mạng')
    const { title, body, tag } = notice
    pushes.push({ endpoint, title, body, tag })
    return true
  },
}
let db: Database
let app: ReturnType<typeof createApp>
let close: () => Promise<void>

beforeAll(async () => {
  const local = await openLocalDatabase()
  const auth = createAuth(local.db, {
    appUrl,
    secret: 'chuoi-bi-mat-chi-dung-trong-test-0123456789',
    sendMail,
  })
  const pomodoro = startPomodoroAlarms(local.db, push)
  app = createApp(local.db, auth, appUrl, push, pomodoro.alarms, sendMail, limits, null, adminEmail)
  db = local.db
  close = async () => {
    await pomodoro.stop()
    await local.close()
  }
}, 30_000)

afterAll(() => close())

type Client = Awaited<ReturnType<typeof signUp>>

function createClient(cookie = '') {
  return async (method: string, path: string, body?: unknown) => {
    const isForm = body instanceof FormData
    const response = await app.request(`${appUrl}/api${path}`, {
      method,
      headers: {
        cookie,
        origin: appUrl,
        ...(!isForm && { 'content-type': 'application/json' }),
      },
      body: body === undefined || isForm ? body : JSON.stringify(body),
    })
    if (response.headers.has('content-disposition')) {
      const data = await response.bytes()
      return { status: response.status, data, cookie: '', headers: response.headers }
    }
    const text = await response.text()
    return {
      status: response.status,
      data: text ? JSON.parse(text) : null,
      cookie: response.headers
        .getSetCookie()
        .map((item) => item.split(';')[0])
        .join('; '),
      headers: response.headers,
    }
  }
}

let count = 0
async function signUp(name: string) {
  const email = `user${++count}@example.com`
  const { cookie, status } = await createClient()('POST', '/auth/sign-up/email', {
    name,
    email,
    password: 'mat-khau-dai',
  })
  expect(status).toBe(200)
  return Object.assign(createClient(cookie), { email })
}

const taskInput = (changes: object = {}) => ({
  id: `task-${++count}`,
  title: 'Nộp báo cáo',
  date: '2026-12-25',
  time: '08:30',
  leadMinutes: null,
  done: false,
  organizationId: null,
  assigneeId: null,
  priority: 'normal',
  label: null,
  courseId: null,
  exam: null,
  note: '',
  steps: [],
  repeat: null,
  repeatUntil: null,
  seriesId: null,
  seriesDate: null,
  cancelled: false,
  postponedCount: 0,
  ...changes,
})

async function createOrganization(owner: Client) {
  const { data } = await owner('POST', '/auth/organization/create', {
    name: 'Nhóm A',
    slug: `nhom-${++count}`,
  })
  return data.id as string
}

async function invite(owner: Client, organizationId: string, email: string) {
  const { data } = await owner('POST', '/auth/organization/invite-member', {
    organizationId,
    email,
    role: 'member',
  })
  return data.id as string
}

async function join(owner: Client, organizationId: string, guest: Client) {
  const invitationId = await invite(owner, organizationId, guest.email)
  const { status } = await guest('POST', '/auth/organization/accept-invitation', { invitationId })
  expect(status).toBe(200)
}

const getOrganization = async (client: Client, id: string) =>
  (await client('GET', '/organizations')).data.find((item: { id: string }) => item.id === id)

describe('đăng nhập', () => {
  it('chưa đăng nhập thì không đọc được dữ liệu', async () => {
    const guest = createClient()
    for (const path of ['/tasks', '/labels', '/day-notes/2026-12-25', '/ideas', '/reminders', '/push/key', '/google-calendar', '/organizations', '/organization-files', '/vault', '/vault/items']) {
      expect((await guest('GET', path)).status).toBe(401)
    }
    expect((await guest('POST', '/feedback')).status).toBe(401)
  })

  it('đúng mật khẩu thì vào được, sai thì không, đăng xuất thì cookie cũ hết hiệu lực', async () => {
    const { email } = await signUp('An')
    const signIn = (password: string) =>
      createClient()('POST', '/auth/sign-in/email', { email, password })

    expect((await signIn('sai-mat-khau')).status).toBe(401)
    const { status, cookie } = await signIn('mat-khau-dai')
    expect(status).toBe(200)

    const an = createClient(cookie)
    expect((await an('GET', '/tasks')).status).toBe(200)
    await an('POST', '/auth/sign-out', {})
    expect((await an('GET', '/tasks')).status).toBe(401)
  })
})

it('từ chối dữ liệu quá lớn, kể cả khi chưa đăng nhập', async () => {
  const name = 'a'.repeat(2 * 1024 * 1024)
  const guest = createClient()
  expect((await guest('POST', '/auth/sign-up/email', { name })).status).toBe(413)
  expect((await guest('POST', '/tasks', { name })).status).toBe(413)
})

describe('quên mật khẩu', () => {
  const requestReset = (email: string) =>
    createClient()('POST', '/auth/request-password-reset', { email })

  it('link trong email đổi được mật khẩu đúng một lần và đăng xuất phiên cũ', async () => {
    const an = await signUp('An')
    expect((await requestReset(an.email)).status).toBe(200)
    const mail = mails.at(-1)!
    expect(mail.to).toBe(an.email)
    const link = mail.text.match(/http\S+/)![0]
    // Chữ hiện ra phải đúng là nơi link dẫn tới.
    expect(mail.html).toContain(`<a href="${link}">${link}</a>`)
    const page = new URL(link)
    expect(page.origin).toBe(appUrl)
    const token = page.searchParams.get('reset')
    const reset = (newPassword: string) =>
      createClient()('POST', '/auth/reset-password', { token, newPassword })
    expect((await reset('ngan')).data.code).toBe('PASSWORD_TOO_SHORT')
    expect((await reset('mat-khau-moi')).status).toBe(200)
    expect((await reset('mat-khau-khac')).data.code).toBe('INVALID_TOKEN')

    expect((await an('GET', '/tasks')).status).toBe(401)
    const signIn = (password: string) =>
      createClient()('POST', '/auth/sign-in/email', { email: an.email, password })
    expect((await signIn('mat-khau-dai')).status).toBe(401)
    expect((await signIn('mat-khau-moi')).status).toBe(200)
  })

  it('email chưa đăng ký thì trả lời y hệt và không gửi gì', async () => {
    const an = await signUp('An')
    const known = await requestReset(an.email)
    const sent = mails.length
    const unknown = await requestReset('khong-co@example.com')
    expect(unknown).toMatchObject({ status: known.status, data: known.data })
    expect(mails).toHaveLength(sent)
  })
})

describe('việc cá nhân', () => {
  it('thêm, tick, sửa, xóa', async () => {
    const an = await signUp('An')
    const input = taskInput()
    expect(await an('POST', '/tasks', input)).toMatchObject({ status: 201, data: input })
    expect((await an('POST', '/tasks', input)).status).toBe(409)

    await an('PATCH', `/tasks/${input.id}`, { done: true })
    await an('PATCH', `/tasks/${input.id}`, { date: '2026-12-26', time: null })
    expect((await an('GET', '/tasks')).data).toEqual([
      { ...input, done: true, date: '2026-12-26', time: null, postponedCount: 1 },
    ])

    expect((await an('DELETE', `/tasks/${input.id}`)).status).toBe(204)
    expect((await an('GET', '/tasks')).data).toEqual([])
  })

  it('nhớ lúc xong và số lần dời sang ngày sau', async () => {
    const an = await signUp('An')
    const input = taskInput()
    const read = async (id = input.id) => {
      const [row] = await db.select().from(task).where(eq(task.id, id))
      return row
    }
    const edit = (changes: object) => an('PATCH', `/tasks/${input.id}`, changes)
    await an('POST', '/tasks', input)
    expect(await read()).toMatchObject({ completedAt: null, postponedCount: 0 })

    await edit({ date: '2026-12-26' })
    await edit({ date: '2026-12-26', title: 'Đổi tên, giữ ngày' })
    await edit({ date: '2026-12-28' })
    expect((await read()).postponedCount).toBe(2)
    // Hoàn tác lần dời vừa rồi.
    await edit({ date: '2026-12-26' })
    expect((await read()).postponedCount).toBe(1)
    // Xóa rồi hoàn tác thì vẫn nhớ đã dời mấy lần.
    const [row] = (await an('GET', '/tasks')).data
    await an('DELETE', `/tasks/${input.id}`)
    await an('POST', '/tasks', row)
    expect((await read()).postponedCount).toBe(1)

    await edit({ done: true })
    const { completedAt } = await read()
    expect(completedAt).toBeInstanceOf(Date)
    await edit({ done: true })
    expect((await read()).completedAt).toEqual(completedAt)
    await edit({ done: false })
    expect((await read()).completedAt).toBeNull()

    // Lần lặp chỉ có dòng riêng khi được tick hoặc dời.
    const series = taskInput({ repeat: 'daily' })
    await an('POST', '/tasks', series)
    const moved = taskInput({ seriesId: series.id, seriesDate: '2026-12-26', date: '2026-12-27' })
    const ticked = taskInput({ seriesId: series.id, seriesDate: '2026-12-25', done: true })
    await an('POST', '/tasks', moved)
    await an('POST', '/tasks', ticked)
    expect(await read(moved.id)).toMatchObject({ completedAt: null, postponedCount: 1 })
    expect(await read(ticked.id)).toMatchObject({ postponedCount: 0 })
    expect((await read(ticked.id)).completedAt).toBeInstanceOf(Date)
  })

  it('người khác không thấy, không sửa, không xóa được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const input = taskInput()
    await an('POST', '/tasks', input)

    expect((await binh('GET', '/tasks')).data).toEqual([])
    expect((await binh('PATCH', `/tasks/${input.id}`, { done: true })).status).toBe(404)
    await binh('DELETE', `/tasks/${input.id}`)
    expect((await an('GET', '/tasks')).data).toEqual([input])
  })

  it('từ chối dữ liệu sai', async () => {
    const an = await signUp('An')
    for (const wrong of [{ title: ' ' }, { date: '2026-02-30' }, { time: '25:00' }]) {
      expect((await an('POST', '/tasks', taskInput(wrong))).status).toBe(400)
    }
  })
})

describe('nhãn tự tạo', () => {
  const labelInput = (changes: object = {}) => ({
    id: `label-${++count}`,
    name: 'Sức khỏe',
    color: 'teal',
    organizationId: null,
    ...changes,
  })

  it('thêm, sửa, gắn vào việc; xóa nhãn thì việc còn nguyên, chỉ mất nhãn', async () => {
    const an = await signUp('An')
    const label = labelInput()
    expect(await an('POST', '/labels', label)).toMatchObject({ status: 201, data: label })
    expect((await an('POST', '/labels', labelInput({ name: 'SỨC KHỎE' }))).status).toBe(409)

    const other = labelInput({ name: 'Gia đình' })
    await an('POST', '/labels', other)
    const edit = { name: 'Tập luyện', color: 'indigo' }
    expect((await an('PATCH', `/labels/${other.id}`, { ...edit, name: 'Sức khỏe' })).status).toBe(409)
    expect((await an('PATCH', `/labels/${label.id}`, edit)).data).toEqual({ ...label, ...edit })

    const input = taskInput({ label: label.id })
    expect((await an('POST', '/tasks', input)).data).toEqual(input)
    expect((await an('DELETE', `/labels/${label.id}`)).status).toBe(204)
    expect((await an('GET', '/labels')).data).toEqual([other])
    expect((await an('GET', '/tasks')).data).toEqual([{ ...input, label: null }])
  })

  it('từ chối tên trống, màu lạ, id của nhãn có sẵn', async () => {
    const an = await signUp('An')
    for (const wrong of [{ name: ' ' }, { color: 'olive' }, { id: 'study' }]) {
      expect((await an('POST', '/labels', labelInput(wrong))).status).toBe(400)
    }
  })

  it('nhãn tổ chức dùng chung cho thành viên, người ngoài không thấy và không đụng được', async () => {
    const [an, binh, chi] = [await signUp('An'), await signUp('Bình'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    const shared = labelInput({ organizationId })
    const own = labelInput()
    expect((await chi('POST', '/labels', shared)).status).toBe(403)
    expect((await binh('POST', '/labels', shared)).status).toBe(201)
    expect((await binh('POST', '/labels', own)).status).toBe(201)

    expect((await an('GET', '/labels')).data).toEqual([shared])
    expect((await chi('GET', '/labels')).data).toEqual([])
    const edit = { name: 'Khác', color: 'blue' }
    expect((await chi('PATCH', `/labels/${shared.id}`, edit)).status).toBe(404)
    const labelled = taskInput({ organizationId, label: shared.id })
    await an('POST', '/tasks', labelled)
    await chi('DELETE', `/labels/${shared.id}`)
    expect((await an('GET', '/tasks')).data).toEqual([labelled])

    // Nhãn của không gian khác, hoặc nhãn không còn, thì bị bỏ khỏi việc.
    await binh('PATCH', `/tasks/${labelled.id}`, { label: own.id })
    expect((await an('GET', '/tasks')).data).toEqual([{ ...labelled, label: null }])
    const series = taskInput({ repeat: 'daily' })
    await chi('POST', '/tasks', series)
    const next = taskInput({ repeat: 'daily', label: shared.id })
    await chi('POST', `/tasks/${series.id}/split`, { date: series.date, next })
    expect((await chi('GET', '/tasks')).data).toEqual([{ ...next, label: null }])
  })
})

describe('chi tiết việc và việc lặp lại', () => {
  const steps = [
    { id: 'a', title: 'Dàn ý', done: false },
    { id: 'b', title: 'Viết', done: false },
  ]
  const occurrence = (seriesId: string, seriesDate: string, changes: object = {}) =>
    taskInput({ seriesId, seriesDate, date: seriesDate, ...changes })

  it('client cũ không gửi trường mới vẫn tạo được, sửa một trường không xóa trường khác', async () => {
    const an = await signUp('An')
    const { id, title, date, time, done, organizationId, assigneeId } = taskInput()
    const old = { id, title, date, time, done, organizationId, assigneeId }
    expect((await an('POST', '/tasks', old)).data).toEqual(taskInput({ id }))

    await an('PATCH', `/tasks/${id}`, { note: 'Nộp bản in', label: 'study', priority: 'high', steps })
    await an('PATCH', `/tasks/${id}`, { done: true })
    await an('PATCH', `/tasks/${id}/steps/b`, { done: true })
    expect((await an('GET', '/tasks')).data[0]).toMatchObject({
      note: 'Nộp bản in',
      label: 'study',
      priority: 'high',
      done: true,
      steps: [steps[0], { ...steps[1], done: true }],
    })
    expect((await an('PATCH', `/tasks/${id}/steps/x`, { done: true })).status).toBe(404)
  })

  it('cắt chuỗi: lần đã xong ở lại, lần chưa xong về sau bị bỏ', async () => {
    const an = await signUp('An')
    const series = taskInput({ repeat: 'daily', date: '2026-12-20' })
    const past = occurrence(series.id, '2026-12-21', { done: true })
    const later = occurrence(series.id, '2026-12-25')
    const laterDone = occurrence(series.id, '2026-12-26', { done: true })
    for (const row of [series, past, later, laterDone]) {
      expect((await an('POST', '/tasks', row)).status).toBe(201)
    }
    // Mỗi ngày của chuỗi chỉ có một dòng.
    expect((await an('POST', '/tasks', occurrence(series.id, '2026-12-21'))).status).toBe(409)

    const next = taskInput({ repeat: 'weekly', date: '2026-12-25' })
    const { status } = await an('POST', `/tasks/${series.id}/split`, { date: '2026-12-25', next })
    expect(status).toBe(204)
    const rows = (await an('GET', '/tasks')).data
    expect(rows).toHaveLength(4)
    expect(rows).toEqual(
      expect.arrayContaining([
        { ...series, repeatUntil: '2026-12-24' },
        past,
        { ...laterDone, seriesId: next.id },
        next,
      ]),
    )

    await an('POST', `/tasks/${next.id}/split`, { date: next.date, next: null })
    const left = (await an('GET', '/tasks')).data.map((row: { id: string }) => row.id)
    expect(left.toSorted()).toEqual([series.id, past.id, laterDone.id].toSorted())
  })

  it('tick bằng id từ thông báo, kể cả lần lặp chưa có dòng riêng', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const [single, daily] = [taskInput(), taskInput({ date: '2026-12-01', repeat: 'daily' })]
    await an('POST', '/tasks', single)
    await an('POST', '/tasks', daily)
    const done = (client: Client, id: string) =>
      client('POST', `/tasks/${encodeURIComponent(id)}/done`, {}).then(({ status }) => status)

    const occurrence = `${daily.id}@2026-12-25`
    expect(await done(binh, single.id)).toBe(404)
    expect(await done(binh, occurrence)).toBe(404)
    // Trước ngày bắt đầu chuỗi, và id không có thật.
    for (const id of [`${daily.id}@2026-11-30`, `${daily.id}@mai`, 'khong-co']) {
      expect(await done(an, id)).toBe(404)
    }
    expect(await done(an, single.id)).toBe(204)
    // Bấm hai lần, hoặc từ hai thiết bị.
    expect(await Promise.all([done(an, occurrence), done(an, occurrence)])).toEqual([204, 204])

    const { data } = await an('GET', '/tasks')
    expect(data).toHaveLength(3)
    expect(data).toContainEqual({ ...single, done: true })
    expect(data).toContainEqual({ ...daily })
    expect(data).toContainEqual({
      ...daily,
      id: occurrence,
      date: '2026-12-25',
      done: true,
      repeat: null,
      seriesId: daily.id,
      seriesDate: '2026-12-25',
    })
  })

  it('người khác không gắn, không cắt, không tick được chuỗi của mình', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const series = taskInput({ repeat: 'daily', steps })
    await an('POST', '/tasks', series)

    expect((await binh('POST', '/tasks', occurrence(series.id, '2026-12-26'))).status).toBe(400)
    const split = { date: '2026-12-26', next: null }
    expect((await binh('POST', `/tasks/${series.id}/split`, split)).status).toBe(404)
    expect((await binh('PATCH', `/tasks/${series.id}/steps/a`, { done: true })).status).toBe(404)
    expect((await an('GET', '/tasks')).data).toEqual([series])
  })
})

describe('ghi chú theo ngày', () => {
  it('mỗi người một ghi chú cho mỗi ngày, để trống thì xóa', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const path = '/day-notes/2026-12-25'
    expect((await an('GET', path)).data).toEqual({ content: '' })
    await an('PUT', path, { content: 'Mang laptop' })
    await an('PUT', path, { content: 'Mang sạc' })

    expect((await an('GET', path)).data).toEqual({ content: 'Mang sạc' })
    expect((await an('GET', '/day-notes/2026-12-26')).data).toEqual({ content: '' })
    expect((await binh('GET', path)).data).toEqual({ content: '' })
    await an('PUT', path, { content: ' ' })
    expect((await an('GET', path)).data).toEqual({ content: '' })
    expect((await an('GET', '/day-notes/hom-nay')).status).toBe(400)
  })
})

describe('ý tưởng', () => {
  it('thêm, sửa từng phần, xóa; người khác không thấy và không đụng được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const input = {
      id: 'idea-1',
      title: 'Làm kênh dạy React',
      note: '',
      directions: [{ id: 'a', title: 'Quay thử', done: false }],
      status: 'new',
      createdAt: '2026-12-25T01:30:00.000Z',
    }
    expect(await an('POST', '/ideas', input)).toMatchObject({ status: 201, data: input })
    expect((await an('POST', '/ideas', input)).status).toBe(409)
    expect((await binh('GET', '/ideas')).data).toEqual([])
    expect((await binh('PATCH', '/ideas/idea-1', { status: 'done' })).status).toBe(404)
    await binh('DELETE', '/ideas/idea-1')

    const directions = [{ ...input.directions[0], taskId: 'task-1' }]
    expect((await an('PATCH', '/ideas/idea-1', { directions })).data).toEqual({
      ...input,
      directions,
    })
    for (const wrong of [{ title: ' ' }, { status: 'later' }, {}]) {
      expect((await an('PATCH', '/ideas/idea-1', wrong)).status).toBe(400)
    }
    expect((await an('DELETE', '/ideas/idea-1')).status).toBe(204)
    expect((await an('GET', '/ideas')).data).toEqual([])
  })
})

describe('môn học', () => {
  const courseInput = (changes: object = {}) => ({
    id: `course-${++count}`,
    name: 'Giải tích',
    code: 'MATH101',
    teacher: '',
    color: 'blue',
    startDate: '2026-12-21',
    endDate: '2027-04-04',
    sessions: [{ id: 's1', day: 1, start: '07:00', end: '09:30', room: 'A101' }],
    skipped: [],
    ...changes,
  })

  it('gắn được vào deadline và lịch thi; xóa môn thì việc còn nguyên', async () => {
    const an = await signUp('An')
    const course = courseInput()
    expect((await an('POST', '/courses', course)).status).toBe(201)
    const skipped = [{ sessionId: 's1', date: '2026-12-28' }]
    expect((await an('PATCH', `/courses/${course.id}`, { skipped })).data).toEqual({
      ...course,
      skipped,
    })

    const exam = { duration: 90, room: 'A101', seat: '27' }
    const input = taskInput({ courseId: course.id, exam })
    expect((await an('POST', '/tasks', input)).data).toMatchObject({ courseId: course.id, exam })
    // Tick không làm mất phần của kỳ thi.
    expect((await an('PATCH', `/tasks/${input.id}`, { done: true })).data.exam).toEqual(exam)

    await an('DELETE', `/courses/${course.id}`)
    expect((await an('GET', '/courses')).data).toEqual([])
    expect((await an('GET', '/tasks')).data).toMatchObject([{ courseId: null, exam }])
  })

  it('người khác không thấy, không sửa, không gắn việc vào môn của mình', async () => {
    const an = await signUp('An')
    const binh = await signUp('Bình')
    const course = courseInput()
    await an('POST', '/courses', course)

    expect((await binh('GET', '/courses')).data).toEqual([])
    expect((await binh('PATCH', `/courses/${course.id}`, { name: 'Khác' })).status).toBe(404)
    await binh('DELETE', `/courses/${course.id}`)
    const input = taskInput({ courseId: course.id })
    expect((await binh('POST', '/tasks', input)).data.courseId).toBeNull()
    const change = { courseId: course.id }
    expect((await binh('PATCH', `/tasks/${input.id}`, change)).data.courseId).toBeNull()
    expect((await an('GET', '/courses')).data).toEqual([course])
  })

  it('từ chối giờ ngược, ngày ngược, kể cả khi chỉ sửa một đầu', async () => {
    const an = await signUp('An')
    const sessions = [{ id: 's1', day: 1, start: '09:30', end: '07:00', room: '' }]
    expect((await an('POST', '/courses', courseInput({ sessions }))).status).toBe(400)
    expect((await an('POST', '/courses', courseInput({ endDate: '2026-12-01' }))).status).toBe(400)
    const course = courseInput()
    await an('POST', '/courses', course)
    const change = { endDate: '2026-12-01' }
    expect((await an('PATCH', `/courses/${course.id}`, change)).status).toBe(400)
  })
})

describe('khung giờ nhắc', () => {
  it('mỗi người có khung giờ riêng', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const slot = { id: 'slot-1', time: '20:00', days: [1, 2], enabled: true }
    await an('POST', '/reminders', slot)

    expect((await binh('GET', '/reminders')).data).toEqual([])
    expect((await binh('PATCH', '/reminders/slot-1', { enabled: false })).status).toBe(404)
    await binh('DELETE', '/reminders/slot-1')

    await an('PATCH', '/reminders/slot-1', { enabled: false })
    expect((await an('GET', '/reminders')).data).toEqual([{ ...slot, enabled: false }])
  })
})

describe('nhắc việc qua push', () => {
  const HOUR = 60 * 60 * 1000
  const everyDay = [0, 1, 2, 3, 4, 5, 6]
  // Mốc xa hơn hiện tại, vì thiết bị vừa đăng ký chỉ nhận các khung giờ từ lúc đó trở đi.
  // 13:00 UTC là 20:00 ở Việt Nam.
  const at = (time: string) => new Date(`2030-01-15T${time}Z`)
  const today = '2030-01-15'

  const register = (client: Client, changes: object = {}) => {
    const endpoint = `https://fcm.googleapis.com/fcm/send/${++count}`
    const body = {
      endpoint,
      keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) },
      timeZone: 'Asia/Ho_Chi_Minh',
      ...changes,
    }
    return client('PUT', '/push/subscription', body).then(({ status }) => ({ status, endpoint }))
  }
  const addSlot = (client: Client, time: string) =>
    client('POST', '/reminders', { id: `slot-${++count}`, time, days: everyDay, enabled: true })
  const sentTo = (endpoint: string) => pushes.filter((item) => item.endpoint === endpoint)

  it('gửi đúng một lần khi đến khung giờ theo múi giờ của thiết bị', async () => {
    const an = await signUp('An')
    const [vietnam, { cookie }] = [
      await register(an),
      await createClient()('POST', '/auth/sign-in/email', {
        email: an.email,
        password: 'mat-khau-dai',
      }),
    ]
    const newYork = await register(Object.assign(createClient(cookie), { email: an.email }), {
      timeZone: 'America/New_York',
    })
    await addSlot(an, '20:00')
    await an('POST', '/tasks', taskInput({ date: today }))
    await an('POST', '/tasks', taskInput({ title: 'Tập thể dục', date: '2030-01-01', repeat: 'daily' }))

    await sendDueReminders(db, push, at('12:59:00'))
    pushes.length = 0
    await sendDueReminders(db, push, at('13:00:00'))
    await sendDueReminders(db, push, at('13:01:00'))
    expect(sentTo(vietnam.endpoint)).toEqual([
      {
        endpoint: vietnam.endpoint,
        title: 'Chưa xong 2 việc hôm nay',
        body: 'Nộp báo cáo, Tập thể dục',
        tag: 'reminder-2030-01-15-20:00',
      },
    ])
    expect(sentTo(newYork.endpoint)).toEqual([])

    // 20:00 ở New York là 01:00 UTC hôm sau.
    await sendDueReminders(db, push, new Date(at('01:00:00').getTime() + 24 * HOUR))
    expect(sentTo(newYork.endpoint)[0].tag).toBe('reminder-2030-01-15-20:00')
  })

  it('nhắc việc tổ chức giao cho mình, không nhắc việc của người khác và khi đã xong hết', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    const { members } = await getOrganization(an, organizationId)
    const binhMember = members.find((item: { email: string }) => item.email === binh.email)
    await an(
      'POST',
      '/tasks',
      taskInput({ date: today, organizationId, assigneeId: binhMember.id }),
    )

    const devices = [await register(an), await register(binh)]
    await addSlot(an, '20:00')
    await addSlot(binh, '20:00')
    await sendDueReminders(db, push, at('12:59:00'))
    await sendDueReminders(db, push, at('13:00:00'))
    expect(devices.map(({ endpoint }) => sentTo(endpoint).length)).toEqual([0, 1])
  })

  it('đăng xuất hoặc trình duyệt đã hủy đăng ký thì thôi gửi', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const devices = [await register(an), await register(binh)]
    for (const client of [an, binh]) {
      await addSlot(client, '20:00')
      await client('POST', '/tasks', taskInput({ date: today }))
    }
    goneEndpoints.add(devices[1].endpoint)
    await an('POST', '/auth/sign-out', {})
    await sendDueReminders(db, push, at('13:00:00'))

    expect(devices.flatMap(({ endpoint }) => sentTo(endpoint))).toEqual([])
    expect((await binh('POST', '/push/test')).status).toBe(404)
  })

  it('báo trước giờ của việc một lần, kể cả khi hai máy chủ cùng chạy hoặc vừa khởi động lại', async () => {
    const an = await signUp('An')
    const { endpoint } = await register(an)
    await an('POST', '/tasks', taskInput({ id: 'hop', title: 'Họp nhóm', date: today, time: '14:00' }))
    await an('POST', '/tasks', taskInput({ title: 'Gọi điện', date: today, time: '14:00' }))

    // 06:50 UTC là 13:50 ở Việt Nam.
    await sendDueReminders(db, push, at('06:49:00'))
    await Promise.all([1, 2].map(() => sendDueReminders(db, push, at('06:50:00'))))
    await sendDueReminders(db, push, at('07:00:00'))
    expect(sentTo(endpoint).map(({ title }) => title).toSorted()).toEqual(['Gọi điện', 'Họp nhóm'])

    // Dời giờ thì báo lại theo giờ mới.
    await an('PATCH', '/tasks/hop', { time: '15:00' })
    await sendDueReminders(db, push, at('07:50:00'))
    expect(sentTo(endpoint)).toHaveLength(3)
    expect(sentTo(endpoint)[2].body).toBe('Hôm nay lúc 15:00')
  })

  it('mức nhắc riêng của việc vẫn báo khi đã tắt mọi mức chung', async () => {
    const an = await signUp('An')
    const { endpoint } = await register(an)
    await an('PUT', '/reminders/preferences', { leadMinutes: null, dayBefore: false, reviewTime: null })
    const task = taskInput({ title: 'Đi khám', date: today, time: '14:00' })
    expect((await an('POST', '/tasks', { ...task, leadMinutes: 43_201 })).status).toBe(400)
    expect((await an('POST', '/tasks', task)).data).toMatchObject({ leadMinutes: null })
    await sendDueReminders(db, push, at('05:59:00'))
    expect((await an('PATCH', `/tasks/${task.id}`, { leadMinutes: 60 })).data).toMatchObject({
      leadMinutes: 60,
    })
    // 06:00 UTC là 13:00 ở Việt Nam.
    for (const time of ['06:00:00', '06:01:00', '07:00:00']) await sendDueReminders(db, push, at(time))
    expect(sentTo(endpoint).map(({ title }) => title)).toEqual(['Đi khám'])

    // Báo trước 3 ngày, cả việc lặp lại mà lần đó chưa có dòng riêng trên máy chủ.
    const later = { date: '2030-01-18', time: '15:00', leadMinutes: 3 * 1440 }
    await an('POST', '/tasks', taskInput({ ...later, title: 'Gia hạn thẻ' }))
    await an('POST', '/tasks', taskInput({ ...later, title: 'Họp tháng', date: '2029-12-18', repeat: 'monthly' }))
    await sendDueReminders(db, push, at('08:00:00'))
    const titles = sentTo(endpoint).map(({ title }) => title)
    expect(titles.slice(1).toSorted()).toEqual(['Gia hạn thẻ', 'Họp tháng'])
  })

  it('hoãn lời nhắc: nhắc lại một lần đúng giờ hẹn trên mọi thiết bị, đổi giờ việc thì thôi', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const { endpoint } = await register(an)
    const { cookie } = await createClient()('POST', '/auth/sign-in/email', {
      email: an.email,
      password: 'mat-khau-dai',
    })
    const laptop = await register(Object.assign(createClient(cookie), { email: an.email }))
    const [meeting, daily] = [
      taskInput({ title: 'Họp nhóm', date: today, time: '14:00' }),
      taskInput({ title: 'Uống thuốc', date: '2030-01-01', time: '14:00', repeat: 'daily' }),
    ]
    await an('POST', '/tasks', meeting)
    await an('POST', '/tasks', daily)
    await an('PUT', '/reminders/preferences', { leadMinutes: null, dayBefore: false, reviewTime: null })

    const path = (id: string) => `/reminders/snoozes/${encodeURIComponent(id)}`
    const snooze = { date: today, time: '14:00', remindAt: at('09:00:00').toISOString() }
    // Lần lặp chưa có dòng riêng trên máy chủ.
    const occurrence = `${daily.id}@${today}`
    expect((await an('PUT', path(meeting.id), snooze)).status).toBe(204)
    expect((await an('PUT', path(occurrence), snooze)).status).toBe(204)
    expect((await binh('PUT', path(meeting.id), snooze)).status).toBe(404)
    expect((await an('PUT', path(meeting.id), { ...snooze, remindAt: 'mai' })).status).toBe(400)
    await binh('DELETE', path(meeting.id))
    expect((await an('GET', '/reminders/snoozes')).data).toContainEqual({ id: meeting.id, ...snooze })
    expect((await binh('GET', '/reminders/snoozes')).data).toEqual([])

    for (const time of ['08:59:00', '09:00:00', '09:01:00']) await sendDueReminders(db, push, at(time))
    for (const device of [endpoint, laptop.endpoint]) {
      expect(sentTo(device).map(({ title }) => title).toSorted()).toEqual(['Họp nhóm', 'Uống thuốc'])
    }

    await an('PUT', path(meeting.id), { ...snooze, remindAt: at('10:00:00').toISOString() })
    await an('PATCH', `/tasks/${meeting.id}`, { time: '18:00' })
    await an('DELETE', path(occurrence))
    await sendDueReminders(db, push, at('10:00:00'))
    expect(sentTo(endpoint)).toHaveLength(2)
  })

  it('mất mạng thì gửi lại ở phút sau, không gửi lại cái đã tới', async () => {
    const an = await signUp('An')
    const { endpoint } = await register(an)
    await addSlot(an, '13:50')
    await an('POST', '/tasks', taskInput({ title: 'Họp nhóm', date: today, time: '14:00' }))
    await sendDueReminders(db, push, at('06:49:00'))

    failingEndpoints.add(endpoint)
    await sendDueReminders(db, push, at('06:50:00'))
    expect(sentTo(endpoint)).toEqual([])
    failingEndpoints.delete(endpoint)
    await sendDueReminders(db, push, at('06:51:00'))
    await sendDueReminders(db, push, at('06:52:00'))
    expect(sentTo(endpoint).map(({ tag }) => tag.split('-')[0]).toSorted()).toEqual(['reminder', 'task'])
  })

  it('tới giờ dọn dẹp thì gửi một lần, chỉ cho người còn việc chưa xong', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const [busy, free] = [await register(an), await register(binh)]
    await an('POST', '/tasks', taskInput({ date: '2030-01-10', time: null }))
    // 21:00 ở Việt Nam.
    await sendDueReminders(db, push, at('13:59:00'))
    await sendDueReminders(db, push, at('14:00:00'))
    await sendDueReminders(db, push, at('14:01:00'))
    expect(sentTo(busy.endpoint)).toMatchObject([
      { title: 'Dọn dẹp công việc: còn 1 việc', tag: 'review-2030-01-15-21:00' },
    ])
    expect(sentTo(free.endpoint)).toEqual([])
  })

  it('mỗi người tự chọn cách nhắc, mặc định báo trước 10 phút', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const path = '/reminders/preferences'
    expect((await an('GET', path)).data).toEqual({
      leadMinutes: 10,
      dayBefore: true,
      reviewTime: '21:00',
    })
    expect((await an('PUT', path, { leadMinutes: 43_201, dayBefore: true })).status).toBe(400)
    await an('PUT', path, { leadMinutes: 30, dayBefore: true })
    await an('PUT', path, { leadMinutes: 30, dayBefore: true, reviewTime: null })
    // App bản cũ không gửi giờ dọn dẹp thì giữ nguyên lựa chọn.
    await an('PUT', path, { leadMinutes: null, dayBefore: false })
    expect((await an('GET', path)).data).toEqual({
      leadMinutes: null,
      dayBefore: false,
      reviewTime: null,
    })
    expect((await binh('GET', path)).data).toEqual({
      leadMinutes: 10,
      dayBefore: true,
      reviewTime: '21:00',
    })

    const { endpoint } = await register(an)
    await an('POST', '/tasks', taskInput({ date: today, time: '14:00' }))
    await sendDueReminders(db, push, at('06:49:00'))
    await sendDueReminders(db, push, at('07:00:00'))
    expect(sentTo(endpoint)).toEqual([])

    // Mức chung tự chọn 2 ngày, cả với lần lặp chưa có dòng riêng.
    await an('PUT', path, { leadMinutes: 2 * 1440, dayBefore: false })
    await an('POST', '/tasks', taskInput({ title: 'Họp', date: '2029-12-17', time: '15:00', repeat: 'monthly' }))
    await sendDueReminders(db, push, at('08:00:00'))
    expect(sentTo(endpoint).map(({ title }) => title)).toEqual(['Họp'])
  })

  describe('phiên tập trung', () => {
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
    const createSession = (id: string, changes: object = {}) => ({
      id,
      taskId: null,
      title: null,
      date: daysAgo(0).slice(0, 10),
      endedAt: daysAgo(0),
      minutes: 25,
      completed: true,
      ...changes,
    })
    const list = async (client: Client) =>
      (await client('GET', '/pomodoro/sessions')).data.map(({ id }: { id: string }) => id)

    it('gửi lại nhiều lần hoặc cùng lúc vẫn chỉ lưu một, của ai người đó thấy', async () => {
      const [an, binh] = [await signUp('An'), await signUp('Bình')]
      const send = () => an('POST', '/pomodoro/sessions', [createSession('a')])
      const results = await Promise.all([send(), send()])
      expect(results.map(({ status }) => status)).toEqual([204, 204])
      await an('POST', '/pomodoro/sessions', [
        createSession('a', { minutes: 50 }),
        createSession('b', { minutes: 7, completed: false, endedAt: daysAgo(-0.01) }),
      ])
      const { data } = await an('GET', '/pomodoro/sessions')
      expect(data).toMatchObject([
        { id: 'a', minutes: 25, completed: true },
        { id: 'b', minutes: 7, completed: false },
      ])
      expect(await list(binh)).toEqual([])
      await binh('POST', '/pomodoro/sessions', [createSession('a')])
      expect(await list(binh)).toEqual(['a'])
    })

    it('chỉ trả về lịch sử đủ cho thống kê, từ chối dữ liệu sai', async () => {
      const an = await signUp('An')
      const old = { date: daysAgo(200).slice(0, 10), endedAt: daysAgo(200) }
      await an('POST', '/pomodoro/sessions', [createSession('cu', old), createSession('moi')])
      expect(await list(an)).toEqual(['moi'])
      for (const body of [
        [],
        [createSession('x', { minutes: 0 })],
        [createSession('x', { minutes: 500 })],
        [createSession('x', { date: 'hôm nay' })],
      ]) {
        expect((await an('POST', '/pomodoro/sessions', body)).status).toBe(400)
      }
      expect((await createClient()('GET', '/pomodoro/sessions')).status).toBe(401)
    })
  })

  describe('hết giờ Pomodoro', () => {
    const MINUTE = 60_000
    const setAlarm = (client: Client, remaining: number | null, phase = 'focus') =>
      client('PUT', '/pomodoro/alarm', { phase, remaining }).then(({ status }) => status)
    const sendAfter = (minutes: number) =>
      sendDueAlarms(db, push, new Date(Date.now() + minutes * MINUTE + GRACE_MS))

    it('báo đúng một lần khi hết giờ, chỉ tới thiết bị đã bấm chạy, kể cả khi hai máy chủ cùng chạy', async () => {
      const an = await signUp('An')
      const { cookie } = await createClient()('POST', '/auth/sign-in/email', {
        email: an.email,
        password: 'mat-khau-dai',
      })
      const laptop = Object.assign(createClient(cookie), { email: an.email })
      const devices = [await register(an), await register(laptop)]
      expect(await setAlarm(an, 25 * MINUTE)).toBe(204)

      await sendAfter(24)
      expect(sentTo(devices[0].endpoint)).toEqual([])
      await Promise.all([sendAfter(25), sendAfter(25)])
      await sendAfter(26)
      expect(sentTo(devices[0].endpoint)).toMatchObject([
        { title: 'Tập trung', tag: 'note-pomodoro' },
      ])
      expect(sentTo(devices[1].endpoint)).toEqual([])
    })

    it('dừng thì không báo, chạy lại thì chỉ báo theo giờ mới', async () => {
      const an = await signUp('An')
      const { endpoint } = await register(an)
      await setAlarm(an, 25 * MINUTE)
      await setAlarm(an, null)
      await sendAfter(25)
      expect(sentTo(endpoint)).toEqual([])

      await setAlarm(an, 25 * MINUTE)
      await setAlarm(an, 5 * MINUTE, 'short')
      await sendAfter(5)
      await sendAfter(25)
      expect(sentTo(endpoint).map(({ title }) => title)).toEqual(['Nghỉ ngắn'])
    })

    it('tự gửi đúng lúc hết giờ, không chờ sang phút mới', async () => {
      const an = await signUp('An')
      const { endpoint } = await register(an)
      await setAlarm(an, 200)
      const startedAt = Date.now()
      await expect.poll(() => sentTo(endpoint).length, { timeout: 8_000 }).toBe(1)
      expect(Date.now() - startedAt).toBeGreaterThan(GRACE_MS)
    }, 10_000)

    it('gửi lỗi thì thử lại, trễ quá 10 phút thì bỏ', async () => {
      const [an, binh] = [await signUp('An'), await signUp('Bình')]
      const devices = [await register(an), await register(binh)]
      failingEndpoints.add(devices[0].endpoint)
      await setAlarm(an, 5 * MINUTE)
      expect(await sendAfter(5)).toBe(false)
      failingEndpoints.delete(devices[0].endpoint)
      expect(await sendAfter(6)).toBe(true)
      await setAlarm(binh, 5 * MINUTE)
      await sendAfter(16)
      expect(devices.map(({ endpoint }) => sentTo(endpoint).length)).toEqual([1, 0])
    })

    it('từ chối khi chưa bật thông báo hoặc thời gian không hợp lệ, tắt thông báo thì mất hẹn', async () => {
      const an = await signUp('An')
      expect(await setAlarm(an, 25 * MINUTE)).toBe(404)
      const { endpoint } = await register(an)
      expect(await setAlarm(an, 24 * 60 * MINUTE)).toBe(400)
      expect(await setAlarm(an, 25 * MINUTE)).toBe(204)
      expect((await an('DELETE', '/push/subscription')).status).toBe(204)
      await sendAfter(25)
      expect(sentTo(endpoint)).toEqual([])
    })
  })

  it('mỗi việc một topic riêng, nhắc tổng hợp dùng chung một topic', () => {
    const notice = { title: '', body: '', expiresAt: 0 }
    const topic = (kind: 'slot' | 'task', tag: string) => getTopic({ ...notice, kind, tag })
    expect(topic('slot', 'a')).toBe(topic('slot', 'b'))
    expect(topic('task', 'a')).not.toBe(topic('task', 'b'))
    // Giới hạn của Web Push: tối đa 32 ký tự base64url.
    expect(topic('task', 'Việc có dấu')).toMatch(/^[\w-]{1,32}$/)
  })

  it('đăng ký lại trên cùng trình duyệt thì chuyển sang người đang đăng nhập', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const { endpoint } = await register(an)
    expect((await an('POST', '/push/test')).status).toBe(204)
    await register(binh, { endpoint })
    expect((await an('POST', '/push/test')).status).toBe(404)
    expect((await binh('POST', '/push/test')).status).toBe(204)
    await binh('DELETE', '/push/subscription')
    expect((await binh('POST', '/push/test')).status).toBe(404)
  })

  it('từ chối địa chỉ không phải dịch vụ push và múi giờ lạ', async () => {
    const an = await signUp('An')
    for (const changes of [
      { endpoint: 'https://example.com/push' },
      { endpoint: 'https://googleapis.com.example.com/push' },
      { endpoint: 'http://fcm.googleapis.com/push' },
      { endpoint: 'http://localhost:8787/' },
      { endpoint: 'khong-phai-url' },
      { timeZone: 'Sao/Hoa' },
      { keys: { p256dh: 'ngan', auth: 'ngan' } },
    ]) {
      expect((await register(an, changes)).status).toBe(400)
    }
  })
})

describe('tổ chức', () => {
  it('chỉ đúng email được mời mới vào được', async () => {
    const [an, binh, chi] = [await signUp('An'), await signUp('Bình'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    const invitationId = await invite(an, organizationId, binh.email)

    const accept = (client: Client) =>
      client('POST', '/auth/organization/accept-invitation', { invitationId })
    expect((await accept(chi)).status).toBe(403)
    expect((await accept(binh)).status).toBe(200)
    expect((await getOrganization(binh, organizationId)).members).toHaveLength(2)
    expect(await getOrganization(chi, organizationId)).toBeUndefined()
  })

  it('thành viên thường không thấy lời mời, không mời, không đổi vai trò, không xóa ai', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    await invite(an, organizationId, 'dung@example.com')

    expect((await getOrganization(an, organizationId)).invitations).toHaveLength(1)
    const seen = await getOrganization(binh, organizationId)
    expect(seen.invitations).toEqual([])

    const [owner, self] = seen.members
    const attempts = [
      ['invite-member', { email: 'x@example.com', role: 'member' }],
      ['update-member-role', { memberId: self.id, role: 'admin' }],
      ['remove-member', { memberIdOrEmail: owner.id }],
      ['delete', {}],
    ] as const
    for (const [action, body] of attempts) {
      const { status } = await binh('POST', `/auth/organization/${action}`, {
        organizationId,
        ...body,
      })
      expect(status, action).toBeGreaterThanOrEqual(400)
    }
    expect((await getOrganization(an, organizationId)).members).toEqual(seen.members)
  })

  it('mẫu thêm nhãn và việc vào nhóm mới, gửi lại không thêm lần hai', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    // 25/12/2026 là thứ Sáu.
    const body = { template: 'roommates', today: '2026-12-25' }
    const organizationId = await createOrganization(an)
    const send = (client: Client) =>
      client('POST', '/organization-templates', { ...body, organizationId })
    expect((await send(binh)).status).toBe(403)
    expect((await send(an)).status).toBe(204)
    expect((await send(an)).status).toBe(204)
    await join(an, organizationId, binh)
    expect((await send(binh)).status).toBe(403)

    const labels = (await an('GET', '/labels')).data as { id: string; name: string }[]
    expect(labels.map((label) => label.name)).toEqual(['Dọn dẹp', 'Tiền phòng', 'Mua chung'])
    const { members } = await getOrganization(an, organizationId)
    const tasks = (await an('GET', '/tasks')).data as Record<string, unknown>[]
    expect(tasks.map(({ title, date, repeat }) => [title, date, repeat])).toEqual([
      ['Mời mọi người vào nhóm', '2026-12-25', null],
      ['Thống nhất nội quy phòng', '2026-12-26', null],
      ['Mua đồ dùng chung', '2026-12-27', null],
      ['Đổ rác', '2026-12-30', 'weekly'],
      ['Dọn phòng chung', '2026-12-27', 'weekly'],
      ['Đóng tiền phòng', '2027-01-05', 'monthly'],
      ['Chia tiền điện, nước, mạng', '2027-01-05', 'monthly'],
    ])
    expect(tasks.map((item) => item.assigneeId)).toEqual([members[0].id, ...Array(6).fill(null)])
    expect(tasks[3].label).toBe(labels[0].id)
  })

  it('mẫu nào cũng gắn đúng nhãn của mình', () => {
    for (const { labels, tasks } of Object.values(GROUP_TEMPLATES)) {
      const names = labels.map((label) => label.name)
      for (const item of tasks) if (item.label) expect(names).toContain(item.label)
    }
  })

  it('ai có link chung cũng vào được một lần, với vai trò thành viên', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    const { data: link, status } = await an('POST', '/organization-links', { organizationId })
    expect(status).toBe(201)
    expect((await getOrganization(an, organizationId)).inviteLink).toEqual(link)

    const path = `/organization-links/${link.token}`
    expect((await createClient()('GET', path)).status).toBe(401)
    expect((await binh('GET', path)).data).toEqual({ organizationName: 'Nhóm A' })
    const joins = await Promise.all([binh('POST', `${path}/join`), binh('POST', `${path}/join`)])
    expect(joins.map((item) => item.data)).toEqual([{ organizationId }, { organizationId }])
    // Chủ sở hữu tự bấm link của mình thì vẫn là chủ sở hữu.
    await an('POST', `${path}/join`)
    const seen = await getOrganization(binh, organizationId)
    expect(seen.members.map((item: { role: string }) => item.role)).toEqual(['owner', 'member'])
    expect(seen.inviteLink).toBeNull()
  })

  it('link chung bị tắt, tạo lại hoặc hết hạn thì không vào được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    const create = async () =>
      (await an('POST', '/organization-links', { organizationId })).data.token as string
    const expectClosed = async (token: string) => {
      const path = `/organization-links/${token}`
      const statuses = [(await binh('GET', path)).status, (await binh('POST', `${path}/join`)).status]
      expect(statuses).toEqual([404, 404])
    }

    const old = await create()
    const replaced = await create()
    await expectClosed(old)
    await an('DELETE', `/organization-links/${organizationId}`)
    await expectClosed(replaced)

    const expired = await create()
    await db.update(organizationLink).set({ expiresAt: new Date(Date.now() - 1000) })
    await expectClosed(expired)
    expect((await getOrganization(an, organizationId)).inviteLink).toBeNull()
  })

  it('chỉ người quản lý tạo và tắt được link chung', async () => {
    const [an, binh, chi] = [await signUp('An'), await signUp('Bình'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    await an('POST', '/organization-links', { organizationId })
    for (const client of [binh, chi]) {
      expect((await client('POST', '/organization-links', { organizationId })).status).toBe(403)
      expect((await client('DELETE', `/organization-links/${organizationId}`)).status).toBe(403)
    }
    expect((await getOrganization(an, organizationId)).inviteLink).toBeTruthy()
  })

  it('thành viên cùng xem, giao và tick việc chung; người ngoài thì không', async () => {
    const [an, binh, chi] = [await signUp('An'), await signUp('Bình'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    const { members } = await getOrganization(an, organizationId)
    const input = taskInput({ organizationId, assigneeId: members[1].id })

    expect((await chi('POST', '/tasks', input)).status).toBe(403)
    expect((await an('POST', '/tasks', input)).status).toBe(201)
    expect((await binh('PATCH', `/tasks/${input.id}`, { done: true })).status).toBe(200)
    expect((await an('GET', '/tasks')).data).toEqual([{ ...input, done: true }])
    expect((await chi('GET', '/tasks')).data).toEqual([])
    expect((await chi('PATCH', `/tasks/${input.id}`, { done: false })).status).toBe(404)
  })

  it('không giao được việc cho người ngoài tổ chức', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    const other = await getOrganization(binh, await createOrganization(binh))
    const assigneeId = other.members[0].id

    expect((await an('POST', '/tasks', taskInput({ organizationId, assigneeId }))).status).toBe(400)
    expect((await an('POST', '/tasks', taskInput({ assigneeId }))).status).toBe(400)
    const input = taskInput({ organizationId })
    await an('POST', '/tasks', input)
    expect((await an('PATCH', `/tasks/${input.id}`, { assigneeId })).status).toBe(400)
  })

  it('rời tổ chức thì mất quyền xem và việc được giao về "chưa giao"', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    const { members } = await getOrganization(an, organizationId)
    const input = taskInput({ organizationId, assigneeId: members[1].id })
    await an('POST', '/tasks', input)

    expect((await binh('POST', '/auth/organization/leave', { organizationId })).status).toBe(200)
    expect((await binh('GET', '/tasks')).data).toEqual([])
    expect((await an('GET', '/tasks')).data).toEqual([{ ...input, assigneeId: null }])
  })

  it('xóa tổ chức thì xóa luôn việc chung, giữ việc cá nhân', async () => {
    const an = await signUp('An')
    const organizationId = await createOrganization(an)
    const personal = taskInput()
    await an('POST', '/tasks', personal)
    await an('POST', '/tasks', taskInput({ organizationId }))

    expect((await an('POST', '/auth/organization/delete', { organizationId })).status).toBe(200)
    expect((await an('GET', '/tasks')).data).toEqual([personal])
  })
})

const createForm = (fields: Record<string, string>, content: Uint8Array<ArrayBuffer>) => {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  form.set('content', new Blob([content]))
  return form
}

describe('kho riêng', () => {
  const keys = { passwordKey: 'khoa-1', recoveryKey: 'khoa-2' }

  it('lưu, sửa, tải lại đúng từng byte; xóa kho thì mất hết mục bên trong', async () => {
    const an = await signUp('An')
    expect((await an('GET', '/vault')).data).toBeNull()
    expect((await an('POST', '/vault/items', { id: 'som', data: 'x' })).status).toBe(404)
    expect((await an('POST', '/vault', keys)).status).toBe(201)
    expect((await an('POST', '/vault', keys)).status).toBe(409)
    await an('PATCH', '/vault', { passwordKey: 'khoa-moi' })
    expect((await an('GET', '/vault')).data).toEqual({ ...keys, passwordKey: 'khoa-moi' })

    const content = new Uint8Array([0, 255, 10, 13, 128])
    await an('POST', '/vault/items', { id: 'login-1', data: 'cũ' })
    await an('PATCH', '/vault/items/login-1', { data: 'mới' })
    const form = createForm({ id: 'file-1', data: 'tên' }, content)
    expect((await an('POST', '/vault/files', form)).status).toBe(201)
    expect((await an('GET', '/vault/items')).data).toEqual([
      { id: 'login-1', data: 'mới' },
      { id: 'file-1', data: 'tên' },
    ])
    expect(new Uint8Array((await an('GET', '/vault/items/file-1/content')).data)).toEqual(content)

    expect((await an('DELETE', '/vault')).status).toBe(204)
    await an('POST', '/vault', keys)
    expect((await an('GET', '/vault/items')).data).toEqual([])
  })

  it('người khác không đọc, sửa, xóa được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    await an('POST', '/vault', keys)
    await binh('POST', '/vault', keys)
    await an('POST', '/vault/files', createForm({ id: 'an-1', data: 'x' }, new Uint8Array(3)))

    expect((await binh('GET', '/vault/items')).data).toEqual([])
    expect((await binh('GET', '/vault/items/an-1/content')).status).toBe(404)
    expect((await binh('PATCH', '/vault/items/an-1', { data: 'y' })).status).toBe(404)
    await binh('DELETE', '/vault/items/an-1')
    await binh('DELETE', '/vault')
    expect((await an('GET', '/vault/items')).data).toEqual([{ id: 'an-1', data: 'x' }])
  })

  it('ảnh thu nhỏ đi kèm file, người khác không xem được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    await an('POST', '/vault', keys)
    const form = createForm({ id: 'anh-1', data: 'x' }, new Uint8Array(3))
    form.set('thumbnail', new Blob([new Uint8Array([7, 8])]))
    expect((await an('POST', '/vault/files', form)).status).toBe(201)
    await an('POST', '/vault/files', createForm({ id: 'chu-1', data: 'x' }, new Uint8Array(3)))

    const thumbnail = await an('GET', '/vault/items/anh-1/thumbnail')
    expect(new Uint8Array(thumbnail.data)).toEqual(new Uint8Array([7, 8]))
    expect((await an('GET', '/vault/items/chu-1/thumbnail')).status).toBe(404)
    expect((await binh('GET', '/vault/items/anh-1/thumbnail')).status).toBe(404)
  })

  it('từ chối file quá lớn và khi kho hết chỗ', async () => {
    const an = await signUp('An')
    await an('POST', '/vault', keys)
    const upload = (id: string, size: number) =>
      an('POST', '/vault/files', createForm({ id, data: 'x' }, new Uint8Array(size)))

    expect((await upload('big', 1001)).status).toBe(413)
    expect((await upload('huge', 300_000)).status).toBe(413)
    expect((await upload('first', 1000)).status).toBe(201)
    expect((await upload('second', 1000)).status).toBe(201)
    expect((await upload('third', 1000)).status).toBe(413)
    // Xóa bớt thì có chỗ lại.
    await an('DELETE', '/vault/items/first')
    expect((await upload('third', 1000)).status).toBe(201)
  })
})

describe('giới hạn dung lượng', () => {
  const MB = 1024 * 1024
  const getUserId = async ({ email }: Client) =>
    (await db.select({ id: user.id }).from(user).where(eq(user.email, email)))[0].id
  /** Ghi thẳng vào database một ý tưởng nặng chừng này. */
  const fill = async (client: Client, bytes: number) =>
    db.insert(idea).values({
      id: `nang-${++count}`,
      userId: await getUserId(client),
      title: 'Nặng',
      note: 'a'.repeat(bytes),
    })

  it('tính riêng file và dữ liệu, của ai người đó thấy', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    expect((await an('GET', '/storage')).data).toEqual({
      limitBytes: 3000,
      fileBytes: 0,
      dataBytes: 0,
    })
    await an('POST', '/vault', { passwordKey: 'a', recoveryKey: 'b' })
    await an('POST', '/vault/files', createForm({ id: 'file-an', data: 'x' }, new Uint8Array(700)))
    await an('POST', '/tasks', taskInput())
    const { data } = await an('GET', '/storage')
    expect(data.fileBytes).toBe(700)
    expect(data.dataBytes).toBeGreaterThan(600)
    expect((await binh('GET', '/storage')).data.dataBytes).toBe(0)
  })

  it('đầy file vẫn thêm được việc, hết hẳn thì vẫn tick, rút gọn, xóa được', async () => {
    const an = await signUp('An')
    const input = taskInput({ note: 'Ghi chú dài' })
    const daily = taskInput({ repeat: 'daily' })
    await an('POST', '/tasks', input)
    await an('POST', '/tasks', daily)
    await an('POST', '/vault', { passwordKey: 'a', recoveryKey: 'b' })

    await fill(an, 3000)
    const upload = createForm({ id: 'het-cho', data: 'x' }, new Uint8Array(1))
    expect((await an('POST', '/vault/files', upload)).status).toBe(413)
    expect((await an('POST', '/tasks', taskInput())).status).toBe(201)

    await fill(an, 2 * MB)
    const rejected = await an('POST', '/tasks', taskInput())
    expect(rejected.status).toBe(413)
    expect(rejected.data.message).toContain('Tài khoản đã dùng hết')
    expect((await an('PUT', '/day-notes/2026-12-25', { content: 'Mới' })).status).toBe(413)
    // Tick một lần lặp là thêm dòng mới, nhưng với người dùng thì chỉ là tick.
    const occurrence = { ...daily, id: `${daily.id}@2026-12-26`, date: '2026-12-26', done: true }
    const series = { repeat: null, seriesId: daily.id, seriesDate: '2026-12-26' }
    expect((await an('POST', '/tasks', { ...occurrence, ...series })).status).toBe(201)

    await fill(an, 2 * MB)
    const path = `/tasks/${input.id}`
    expect((await an('PATCH', path, { note: 'a'.repeat(500) })).status).toBe(413)
    expect((await an('PATCH', path, { done: true, time: null })).status).toBe(200)
    expect((await an('PATCH', path, { note: '' })).status).toBe(200)
    expect((await an('GET', '/ideas')).data).toHaveLength(3)
    expect((await an('DELETE', path)).status).toBe(204)
  })

  it('đổi được giới hạn của riêng một tài khoản', async () => {
    const an = await signUp('An')
    await fill(an, 3 * MB)
    expect((await an('POST', '/tasks', taskInput())).status).toBe(413)
    await db.insert(storageLimit).values({ userId: await getUserId(an), megabytes: 5 })
    expect((await an('GET', '/storage')).data.limitBytes).toBe(5 * MB)
    expect((await an('POST', '/tasks', taskInput())).status).toBe(201)
  })

  it('nhóm có dung lượng riêng, người ngoài không xem được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const organizationId = await createOrganization(an)
    await fill(an, 4 * MB)
    const upload = (id: string) =>
      an(
        'POST',
        '/organization-files',
        createForm({ id, organizationId, name: 'a.txt' }, new Uint8Array(1000)),
      )
    expect((await upload('nhom-1')).status).toBe(201)
    expect((await upload('nhom-2')).status).toBe(201)
    const rejected = await upload('nhom-3')
    expect(rejected.status).toBe(413)
    expect(rejected.data.message).toContain('Nhóm đã dùng hết')
    expect((await an('POST', '/tasks', taskInput({ organizationId }))).status).toBe(201)

    const path = `/storage/organizations/${organizationId}`
    expect((await an('GET', path)).data).toMatchObject({ limitBytes: 3000, fileBytes: 2000 })
    expect((await binh('GET', path)).status).toBe(403)
  })

  it('làm chủ tối đa 5 nhóm, vẫn vào được nhóm của người khác', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    for (let index = 0; index < MAX_OWNED_ORGANIZATIONS; index++) await createOrganization(an)
    const { status, data } = await an('POST', '/auth/organization/create', {
      name: 'Nhóm thừa',
      slug: `nhom-${++count}`,
    })
    expect(status).toBe(403)
    expect(data.code).toBe('YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS')
    await join(binh, await createOrganization(binh), an)
  })
})

describe('tài liệu của tổ chức', () => {
  it('thành viên xem và tải được, người ngoài thì không; chỉ người tải lên hoặc quản lý xóa được', async () => {
    const [an, binh, chi] = [await signUp('An'), await signUp('Bình'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    await join(an, organizationId, binh)
    const content = new Uint8Array([1, 2, 3])
    const upload = (client: Client, id: string) =>
      client(
        'POST',
        '/organization-files',
        createForm({ id, organizationId, name: "Hợp đồng (bản 'A').html" }, content),
      )

    expect((await upload(chi, 'chi-1')).status).toBe(403)
    expect((await upload(an, 'an-1')).status).toBe(201)
    expect((await upload(binh, 'binh-1')).status).toBe(201)

    expect((await binh('GET', '/organization-files')).data).toMatchObject([
      { id: 'binh-1', uploaderName: 'Bình', size: 3 },
      { id: 'an-1', uploaderName: 'An', size: 3 },
    ])
    const downloaded = await binh('GET', '/organization-files/an-1/content')
    expect(new Uint8Array(downloaded.data)).toEqual(content)
    // File HTML không được mở thẳng trong app.
    expect(downloaded.headers.get('content-type')).toBe('application/octet-stream')
    expect(downloaded.headers.get('content-disposition')).toMatch(/^attachment; /)

    expect((await chi('GET', '/organization-files')).data).toEqual([])
    expect((await chi('GET', '/organization-files/an-1/content')).status).toBe(404)
    await chi('DELETE', '/organization-files/an-1')
    expect((await binh('DELETE', '/organization-files/an-1')).status).toBe(403)
    expect((await an('GET', '/organization-files')).data).toHaveLength(2)

    expect((await an('DELETE', '/organization-files/binh-1')).status).toBe(204)
    await binh('POST', '/auth/organization/leave', { organizationId })
    expect((await binh('GET', '/organization-files/an-1/content')).status).toBe(404)
  })

  it('ảnh thu nhỏ chỉ thành viên xem được, quá lớn thì từ chối', async () => {
    const [an, chi] = [await signUp('An'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    const upload = (id: string, thumbnailSize: number) => {
      const form = createForm({ id, organizationId, name: 'bang.jpg' }, new Uint8Array(3))
      if (thumbnailSize) form.set('thumbnail', new Blob([new Uint8Array(thumbnailSize)]))
      return an('POST', '/organization-files', form)
    }
    expect((await upload('nho', 0)).status).toBe(201)
    expect((await upload('vua', 10)).status).toBe(201)
    expect((await upload('lon', 60_000)).status).toBe(400)

    expect((await an('GET', '/organization-files')).data).toMatchObject([
      { id: 'vua', hasThumbnail: true },
      { id: 'nho', hasThumbnail: false },
    ])
    const thumbnail = await an('GET', '/organization-files/vua/thumbnail')
    expect(thumbnail.data).toHaveLength(10)
    // Do thành viên tải lên nên cũng không được để trình duyệt mở thẳng.
    expect(thumbnail.headers.get('content-type')).toBe('application/octet-stream')
    expect((await an('GET', '/organization-files/nho/thumbnail')).status).toBe(404)
    expect((await chi('GET', '/organization-files/vua/thumbnail')).status).toBe(404)
  })
})

describe('xóa tài khoản', () => {
  const password = 'mat-khau-dai'
  const remove = (client: Client, body: object = { password }) => client('POST', '/account/delete', body)
  const roles = async (client: Client, organizationId: string) =>
    (await getOrganization(client, organizationId)).members.map(
      (item: { name: string; role: string }) => [item.name, item.role],
    )

  it('sai mật khẩu thì không xóa gì, sai nhiều lần thì phải đợi', async () => {
    const an = await signUp('An')
    expect((await createClient()('POST', '/account/delete', { password })).status).toBe(401)
    expect((await remove(an, {})).status).toBe(400)
    for (let i = 0; i < 5; i++) {
      expect(await remove(an, { password: 'sai' })).toMatchObject({
        status: 400,
        data: { message: 'Mật khẩu chưa đúng.' },
      })
    }
    expect((await remove(an)).status).toBe(429)
    expect((await an('GET', '/tasks')).status).toBe(200)
  })

  it('mất hết dữ liệu cá nhân, đăng xuất mọi thiết bị, email đăng ký lại được', async () => {
    const [an, binh] = [await signUp('An'), await signUp('Bình')]
    const account = { email: an.email, password }
    const phone = createClient((await createClient()('POST', '/auth/sign-in/email', account)).cookie)
    await an('POST', '/tasks', taskInput())
    const kept = taskInput()
    await binh('POST', '/tasks', kept)
    await an('POST', '/vault', { passwordKey: 'a', recoveryKey: 'b' })
    const itemId = `vault-${++count}`
    const saved = await an('POST', '/vault/files', createForm({ id: itemId, data: 'x' }, new Uint8Array([1])))
    expect(saved.status).toBe(201)
    await invite(binh, await createOrganization(binh), an.email)
    await createClient()('POST', '/auth/request-password-reset', { email: an.email })

    const [{ id: userId }] = await db.select().from(user).where(eq(user.email, an.email))
    expect((await remove(an)).status).toBe(204)
    expect((await an('GET', '/tasks')).status).toBe(401)
    expect((await phone('GET', '/tasks')).status).toBe(401)
    expect((await createClient()('POST', '/auth/sign-in/email', account)).status).toBe(401)
    expect(await db.select().from(vaultItem).where(eq(vaultItem.id, itemId))).toEqual([])
    expect(await db.select().from(session).where(eq(session.userId, userId))).toEqual([])
    expect(await db.select().from(invitation).where(eq(invitation.email, an.email))).toEqual([])
    expect(await db.query.verification.findMany({ where: (row, { eq }) => eq(row.value, userId) })).toEqual([])
    expect((await binh('GET', '/tasks')).data).toEqual([kept])

    const again = await createClient()('POST', '/auth/sign-up/email', { ...account, name: 'An' })
    expect(again.status).toBe(200)
    expect((await createClient(again.cookie)('GET', '/tasks')).data).toEqual([])
  })

  it('nhóm còn người thì ở lại với chủ sở hữu mới, nhóm một mình thì xóa', async () => {
    const [an, binh, chi] = [await signUp('An'), await signUp('Bình'), await signUp('Chi')]
    const organizationId = await createOrganization(an)
    const aloneId = await createOrganization(an)
    await join(an, organizationId, binh)
    await join(an, organizationId, chi)
    const { members } = await getOrganization(an, organizationId)
    const [self, , third] = members
    await an('POST', '/auth/organization/update-member-role', {
      organizationId,
      memberId: third.id,
      role: 'admin',
    })
    const input = taskInput({ organizationId, assigneeId: self.id })
    await an('POST', '/tasks', input)
    const fileId = `an-${++count}`
    await an(
      'POST',
      '/organization-files',
      createForm({ id: fileId, organizationId, name: 'a.txt' }, new Uint8Array([1])),
    )
    const dung = await signUp('Dũng')
    const invitationId = await invite(an, organizationId, dung.email)

    expect((await remove(an)).status).toBe(204)
    // Chi là quản trị viên nên được chọn trước Bình, dù vào sau.
    expect(await roles(binh, organizationId)).toEqual([['Bình', 'member'], ['Chi', 'owner']])
    expect((await binh('GET', '/tasks')).data).toEqual([{ ...input, assigneeId: null }])
    expect((await binh('GET', '/organization-files')).data).toMatchObject([
      { id: fileId, uploaderId: null, uploaderName: null },
    ])
    const accepted = await dung('POST', '/auth/organization/accept-invitation', { invitationId })
    expect(accepted.status).toBe(200)
    const organizations = await db.query.organization.findMany()
    expect(organizations.map((item) => item.id)).not.toContain(aloneId)

    // Không còn quản trị viên thì tới thành viên vào sớm nhất. Thành viên thường đi thì không đổi chủ.
    await remove(chi)
    expect(await roles(dung, organizationId)).toEqual([['Bình', 'owner'], ['Dũng', 'member']])
    await remove(dung)
    expect(await roles(binh, organizationId)).toEqual([['Bình', 'owner']])
  })
})

describe('góp ý', () => {
  const input = { kind: 'bug', message: 'Bấm tick\nkhông <b>gạch</b>', view: 'week' }

  it('gửi về hộp thư của app, kèm tên và email người góp ý', async () => {
    const an = await signUp('An')
    expect((await an('POST', '/feedback', input)).status).toBe(204)
    const mail = mails.at(-1)!
    expect(mail).toMatchObject({
      to: CONTACT_EMAIL,
      subject: '[Góp ý] Báo lỗi: Bấm tick không <b>gạch</b>',
    })
    expect(mail.text).toContain(`An (${an.email})`)
    expect(mail.html).not.toContain('<b>')
    expect((await an('POST', '/feedback', { ...input, message: ' ' })).status).toBe(400)
  })

  it('gửi lỗi thì báo và không mất lượt, quá 5 góp ý một ngày thì phải đợi', async () => {
    const an = await signUp('An')
    mailFails = true
    expect((await an('POST', '/feedback', input)).status).toBe(500)
    mailFails = false
    for (let i = 0; i < 5; i++) expect((await an('POST', '/feedback', input)).status).toBe(204)
    expect((await an('POST', '/feedback', input)).status).toBe(429)
  })
})

describe('thống kê cho admin', () => {
  const DAY_MS = 86_400_000
  const now = new Date('2026-12-27T18:00:00Z') // 01:00 ngày 28 ở Việt Nam
  const daysAgo = (amount: number) => new Date(now.getTime() - amount * DAY_MS)
  const dayOf = (amount: number) => getStatsDay(daysAgo(amount))

  /** Máy chủ riêng, để số liệu không lẫn tài khoản của các test khác. */
  async function openStats() {
    const local = await openLocalDatabase()
    const addUser = (id: string, createdAt: Date) =>
      local.db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt, updatedAt: createdAt })
    const addVisit = (userId: string, date: string, installed = false) =>
      local.db.insert(appVisit).values({ userId, date, installed })
    return { ...local, addUser, addVisit }
  }

  it('chỉ admin xem được, người khác và người chưa đăng nhập thì không', async () => {
    const an = await signUp('An')
    expect((await an('GET', '/admin')).data).toEqual({ isAdmin: false })
    expect((await an('GET', '/admin/stats')).status).toBe(403)
    expect((await createClient()('GET', '/admin/stats')).status).toBe(401)
    const list = { search: '', page: 0 }
    expect(await an('POST', '/admin/users', list)).toMatchObject({
      status: 403,
      data: { message: 'Bạn không có quyền xem trang này' },
    })
    expect((await createClient()('POST', '/admin/users', list)).status).toBe(401)

    await db.update(user).set({ email: adminEmail }).where(eq(user.email, an.email))
    expect((await an('GET', '/admin')).data).toEqual({ isAdmin: true })
    const { status, data } = await an('GET', '/admin/stats')
    expect(status).toBe(200)
    // Số liệu không kèm thông tin của ai, danh sách thì không có email admin.
    expect(JSON.stringify(data)).not.toContain('@')
    const users = await an('POST', '/admin/users', list)
    expect(users.status).toBe(200)
    expect(JSON.stringify(users.data)).not.toContain(adminEmail)
    expect((await an('POST', '/admin/users', { search: '', page: -1 })).status).toBe(400)
  })

  it('không đăng ký mới được bằng email admin', async () => {
    const local = await openLocalDatabase()
    const auth = createAuth(local.db, {
      appUrl,
      secret: 'chuoi-bi-mat-chi-dung-trong-test-0123456789',
      sendMail,
      adminEmail,
    })
    const register = async (email: string) => {
      const response = await auth.handler(
        new Request(`${appUrl}/api/auth/sign-up/email`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: appUrl },
          body: JSON.stringify({ name: 'Lạ', email, password: 'mat-khau-dai' }),
        }),
      )
      return { status: response.status, code: ((await response.json()) as { code?: string }).code }
    }
    const refused = { status: 422, code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' }
    expect(await register(adminEmail)).toEqual(refused)
    expect(await register('ADMIN@Example.com')).toEqual(refused)
    expect((await register('khac@example.com')).status).toBe(200)
    await local.close()
  })

  it('mở app nhiều lần trong ngày chỉ tính một, nhớ là từng mở từ màn hình chính', async () => {
    const binh = await signUp('Bình')
    for (const installed of [false, true, false]) {
      expect((await binh('POST', '/visits', { installed })).status).toBe(204)
    }
    const [{ id }] = await db.select().from(user).where(eq(user.email, binh.email))
    expect(await db.select().from(appVisit).where(eq(appVisit.userId, id))).toEqual([
      { userId: id, date: getStatsDay(new Date()), installed: true },
    ])
  })

  it('đếm theo ngày Việt Nam, không tính admin và người có trước khi bắt đầu ghi', async () => {
    const { db, close, addUser, addVisit } = await openStats()
    await addUser('admin', daysAgo(20))
    await addUser('cu', daysAgo(20))
    await addUser('quay-lai', daysAgo(8))
    await addUser('bo', daysAgo(8))
    await addUser('bon-ngay', daysAgo(4))
    // 17:30 UTC đã là ngày hôm sau ở Việt Nam.
    await addUser('moi', new Date('2026-12-27T17:30:00Z'))
    await addVisit('admin', dayOf(10))
    await addVisit('admin', dayOf(0))
    await addVisit('cu', dayOf(0))
    await addVisit('quay-lai', dayOf(8))
    await addVisit('quay-lai', dayOf(1), true)
    await addVisit('bo', dayOf(8))
    await addVisit('bo', dayOf(6))
    await addVisit('bon-ngay', dayOf(1))
    await addVisit('moi', dayOf(0))

    const { days, ...stats } = await getAdminStats(db, 'admin', now)
    expect(stats).toEqual({
      accounts: 5,
      registeredThisWeek: 2,
      openedToday: 2,
      openedThisWeek: 5,
      opened: 5,
      installed: 1,
      notified: 0,
      retention: [
        { after: 3, total: 3, returned: 2 },
        { after: 7, total: 2, returned: 1 },
      ],
      since: dayOf(10),
    })
    expect(days).toHaveLength(14)
    expect(days.at(-1)).toEqual({ date: '2026-12-28', opened: 2, registered: 1 })
    expect(days.at(-9)).toEqual({ date: '2026-12-20', opened: 2, registered: 2 })
    await close()
  })

  it('danh sách người mới đứng trước, chia trang, tìm không dấu, chỉ có đúng các cột cần xem', async () => {
    const { db, close, addUser, addVisit } = await openStats()
    await addUser('admin', daysAgo(30))
    for (let index = 0; index < 11; index++) await addUser(`nguoi-${index}`, daysAgo(index))
    await db.update(user).set({ name: 'Đặng Ánh' }).where(eq(user.id, 'nguoi-10'))
    await addVisit('nguoi-10', dayOf(5))
    await addVisit('nguoi-10', dayOf(2))

    const first = await getUserPage(db, 'admin', '', 0)
    expect(first.total).toBe(11)
    expect(first.users.map(({ id }) => id)).toEqual(
      Array.from({ length: 10 }, (_, index) => `nguoi-${index}`),
    )
    expect(first.users[0].lastOpenedOn).toBeNull()
    const last = {
      id: 'nguoi-10',
      name: 'Đặng Ánh',
      email: 'nguoi-10@example.com',
      registeredOn: dayOf(10),
      lastOpenedOn: dayOf(2),
    }
    expect((await getUserPage(db, 'admin', '', 1)).users).toEqual([last])
    expect(await getUserPage(db, 'admin', 'dang anh', 0)).toEqual({ users: [last], total: 1 })
    expect(await getUserPage(db, 'admin', 'admin@', 0)).toEqual({ users: [], total: 0 })
    await close()
  })

  it('chưa có dữ liệu thì mọi số là 0', async () => {
    const { db, close } = await openStats()
    const stats = await getAdminStats(db, 'admin', now)
    expect(stats).toMatchObject({ accounts: 0, openedToday: 0, opened: 0, since: null })
    expect(stats.retention[0]).toEqual({ after: 3, total: 0, returned: 0 })
    await close()
  })
})
