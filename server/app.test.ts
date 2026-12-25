import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { createAuth } from './auth.ts'
import { openLocalDatabase } from './db/client.ts'

const appUrl = 'http://localhost:5173'
let app: ReturnType<typeof createApp>
let close: () => Promise<void>

beforeAll(async () => {
  const local = await openLocalDatabase()
  close = local.close
  const auth = createAuth(local.db, {
    appUrl,
    secret: 'chuoi-bi-mat-chi-dung-trong-test-0123456789',
  })
  app = createApp(local.db, auth, appUrl)
}, 30_000)

afterAll(() => close())

type Client = Awaited<ReturnType<typeof signUp>>

function createClient(cookie = '') {
  return async (method: string, path: string, body?: unknown) => {
    const response = await app.request(`${appUrl}/api${path}`, {
      method,
      headers: { cookie, origin: appUrl, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    return {
      status: response.status,
      data: text ? JSON.parse(text) : null,
      cookie: response.headers
        .getSetCookie()
        .map((item) => item.split(';')[0])
        .join('; '),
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
  done: false,
  organizationId: null,
  assigneeId: null,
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
    for (const path of ['/tasks', '/reminders', '/organizations']) {
      expect((await guest('GET', path)).status).toBe(401)
    }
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

describe('việc cá nhân', () => {
  it('thêm, tick, sửa, xóa', async () => {
    const an = await signUp('An')
    const input = taskInput()
    expect(await an('POST', '/tasks', input)).toMatchObject({ status: 201, data: input })
    expect((await an('POST', '/tasks', input)).status).toBe(409)

    await an('PATCH', `/tasks/${input.id}`, { done: true })
    await an('PATCH', `/tasks/${input.id}`, { date: '2026-12-26', time: null })
    expect((await an('GET', '/tasks')).data).toEqual([
      { ...input, done: true, date: '2026-12-26', time: null },
    ])

    expect((await an('DELETE', `/tasks/${input.id}`)).status).toBe(204)
    expect((await an('GET', '/tasks')).data).toEqual([])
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
