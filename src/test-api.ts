import { splitSeries } from './lib/repeat'
import type { AdminStats, AdminUser } from '../shared/admin'
import type { GoogleCalendarStatus } from '../shared/google-calendar'
import type { FocusSession } from '../shared/pomodoro'
import { DEFAULT_PREFERENCES } from '../shared/reminders'
import type { Course, Label, Organization, ReminderSlot, Snooze, Task } from './types'

interface Data {
  tasks?: Task[]
  reminders?: ReminderSlot[]
  organizations?: Organization[]
  labels?: Label[]
  courses?: Course[]
  google?: Partial<GoogleCalendarStatus>
  /** Có thì người đang đăng nhập là admin. */
  adminStats?: AdminStats
  adminUsers?: AdminUser[]
}

const DISCONNECTED: GoogleCalendarStatus = {
  configured: true,
  connected: false,
  email: null,
  syncedAt: null,
  error: null,
  unsupported: [],
}

/** Máy chủ giả giữ dữ liệu trong bộ nhớ, đủ để test giao diện. Backend thật test ở server/. */
export function createFakeApi({
  tasks = [],
  reminders = [],
  organizations = [],
  labels = [],
  courses = [],
  google,
  adminStats,
  adminUsers = [],
}: Data = {}) {
  const lists = new Map<string, { id: string }[]>([
    ['tasks', tasks],
    ['reminders', reminders],
    ['labels', labels],
    ['ideas', []],
    ['courses', courses],
    ['organizations', organizations],
    ['vault/items', []],
  ])

  let calendar = { ...DISCONNECTED, ...google }

  let focusSessions: FocusSession[] = []

  let vault: object | null = null
  let preferences = DEFAULT_PREFERENCES
  let snoozes: Snooze[] = []

  const notes = new Map<string, object>()

  return async (input: string, init: RequestInit = {}) => {
    const [, name, path] = input.match(/^\/api\/(vault\/items|[^/]+)\/?(.*)$/) ?? []
    if (name === 'vault') {
      if (init.body) vault = { ...vault, ...JSON.parse(String(init.body)) }
      return Response.json(vault)
    }
    if (name === 'visits') return new Response(null, { status: 204 })
    if (name === 'admin' && path === 'users') {
      const { search } = JSON.parse(String(init.body))
      const users = adminUsers.filter((user) => user.email.includes(search))
      return Response.json({ users, total: users.length })
    }
    if (name === 'admin') {
      return Response.json(path === 'stats' ? adminStats : { isAdmin: Boolean(adminStats) })
    }
    if (name === 'storage') {
      return Response.json({ limitBytes: 20 * 1024 * 1024, fileBytes: 0, dataBytes: 0 })
    }
    if (name === 'pomodoro') {
      if (init.method === 'POST') {
        const known = new Set(focusSessions.map((item) => item.id))
        const sent = JSON.parse(String(init.body)) as FocusSession[]
        focusSessions = [...focusSessions, ...sent.filter((item) => !known.has(item.id))]
      }
      return Response.json(path === 'sessions' ? focusSessions : {})
    }
    if (name === 'google-calendar') {
      if (init.method === 'DELETE') calendar = { ...calendar, connected: false, error: null }
      return Response.json(calendar)
    }
    if (name === 'organization-links') {
      const inviteLink =
        init.method === 'POST' ? { token: 'link-chung', expiresAt: '2027-01-01T05:00:00.000Z' } : null
      lists.set(
        'organizations',
        (lists.get('organizations') ?? []).map((item) => ({ ...item, inviteLink })),
      )
      return Response.json(inviteLink)
    }
    const items = lists.get(name) ?? []
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    const [id, action, stepId] = decodeURIComponent(path).split('/')

    if (name === 'reminders' && id === 'preferences') {
      preferences = body ?? preferences
      return Response.json(preferences)
    }
    if (name === 'reminders' && id === 'snoozes') {
      if (action) snoozes = snoozes.filter((item) => item.id !== action)
      if (init.method === 'PUT') snoozes = [...snoozes, { id: action, ...body }]
      return Response.json(snoozes)
    }
    if (name === 'day-notes') {
      if (body) notes.set(id, body)
      return Response.json(notes.get(id) ?? { content: '' })
    }
    if (action === 'split') {
      lists.set(name, splitSeries(items as Task[], id, body.date, body.next))
      return Response.json({})
    }
    if (action === 'steps') {
      const steps = (items as Task[]).find((task) => task.id === id)?.steps ?? []
      Object.assign(steps.find((step) => step.id === stepId) ?? {}, body)
      return Response.json({})
    }

    if (init.method === 'POST' && items.some((item) => item.id === body.id)) {
      return Response.json({ message: 'Đã có' }, { status: 409 })
    }
    if (init.method === 'POST') lists.set(name, [...items, body])
    if (init.method === 'DELETE') {
      lists.set(
        name,
        items.filter((item) => item.id !== id),
      )
    }
    if (init.method === 'PATCH') {
      lists.set(
        name,
        items.map((item) => (item.id === id ? { ...item, ...body } : item)),
      )
    }
    return Response.json(init.method === 'GET' ? lists.get(name) : {})
  }
}
