import type { GoogleEvent } from './event.ts'

type StoredEvent = GoogleEvent & { version: number }

const json = (body: unknown, status = 200) => Response.json(body, { status })
const fail = (status: number, reason: string) => json({ error: { errors: [{ reason }] } }, status)

/** Google giả trong bộ nhớ, chỉ đủ cho phần API mà app dùng. Lịch luôn ở giờ Việt Nam. */
export function createFakeGoogle() {
  const calendars = new Map<string, Map<string, StoredEvent>>()
  let count = 0
  let version = 0
  const state = {
    calendars,
    account: { sub: 'google-1', email: 'vanh@gmail.com' },
    scope: 'openid email https://www.googleapis.com/auth/calendar.app.created',
    /** Quyền đã bị thu hồi ở trang tài khoản Google. */
    revoked: false,
    revokedTokens: [] as string[],
    /** Sync token cũ hơn mốc này thì hết hạn. */
    minSyncVersion: 0,
    /** Các lệnh ghi đã nhận, dạng `PATCH <id>`. */
    writes: [] as string[],
  }

  const getOccurrences = (event: StoredEvent, from: string, to: string) => {
    const rule = event.recurrence?.[0] ?? ''
    const step = rule.includes('WEEKLY') ? 7 : 1
    const until = rule.match(/UNTIL=(\d{8})/)?.[1] ?? '99999999'
    const time = event.start?.dateTime?.slice(10, 19)
    const day = new Date(`${event.start?.date ?? event.start?.dateTime?.slice(0, 10)}T00:00:00Z`)
    const items: GoogleEvent[] = []
    for (; day.toISOString() < to; day.setUTCDate(day.getUTCDate() + step)) {
      const date = day.toISOString().slice(0, 10)
      if (date.replaceAll('-', '') > until) break
      if (day.toISOString() < from) continue
      const start = time ? { dateTime: `${date}${time}+07:00` } : { date }
      items.push({
        id: `${event.id}_${date.replaceAll('-', '')}`,
        status: 'confirmed',
        summary: event.summary,
        description: event.description,
        start,
        end: start,
        recurringEventId: event.id,
        originalStartTime: start,
      })
    }
    return items
  }

  const findEvent = (events: Map<string, StoredEvent>, id: string) => {
    const stored = events.get(id)
    if (stored) return stored
    const parent = events.get(id.split('_')[0])
    if (!parent?.recurrence) return
    return getOccurrences(parent, '0', '2030').find((item) => item.id === id)
  }

  /** Ghi như người dùng sửa thẳng trên Google Calendar. */
  const write = (calendarId: string, id: string, changes: Partial<GoogleEvent>) => {
    const events = calendars.get(calendarId)!
    const { start, end, ...rest } = changes
    const withOffset = (value: GoogleEvent['start']) =>
      value?.dateTime
        ? { dateTime: value.dateTime.replace(/(T[\d:]{8})$/, '$1+07:00') }
        : { date: value?.date }
    const next: StoredEvent = {
      status: 'confirmed',
      ...findEvent(events, id),
      ...rest,
      ...(start && { start: withOffset(start), end: withOffset(end ?? start) }),
      id,
      version: ++version,
    }
    events.set(id, next)
    return next
  }

  const handleEvents = (request: Request, calendarId: string, path: string[], body: object) => {
    const events = calendars.get(calendarId)
    if (!events) return fail(404, 'notFound')
    const [id, action] = path
    const params = new URL(request.url).searchParams

    if (request.method === 'GET' && action === 'instances') {
      const items = getOccurrences(events.get(id)!, params.get('timeMin')!, params.get('timeMax')!)
      return json({ items: items.map((item) => events.get(item.id) ?? item) })
    }
    if (request.method === 'GET') {
      const since = Number(params.get('syncToken') ?? 0)
      if (params.has('syncToken') && since < state.minSyncVersion) return fail(410, 'fullSyncRequired')
      const items = [...events.values()].filter((event) => event.version > since)
      // Mỗi trang hai sự kiện, để phần đọc nhiều trang luôn được chạy qua.
      const offset = Number(params.get('pageToken') ?? 0)
      const isLast = offset + 2 >= items.length
      return json({
        items: items.slice(offset, offset + 2),
        ...(isLast ? { nextSyncToken: String(version) } : { nextPageToken: String(offset + 2) }),
      })
    }

    state.writes.push(`${request.method} ${id ?? ''}`.trim())
    if (request.method === 'POST') return json(write(calendarId, `ev${++count}`, body))
    const current = findEvent(events, id)
    if (!current) return fail(404, 'notFound')
    if (current.status === 'cancelled' && request.method === 'DELETE') return fail(410, 'deleted')
    if (request.method === 'PATCH') return json(write(calendarId, id, body))
    write(calendarId, id, { status: 'cancelled' })
    return new Response(null, { status: 204 })
  }

  const send = async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    const text = await request.text()

    if (url.pathname === '/revoke') {
      state.revokedTokens.push(String(new URLSearchParams(String(init?.body)).get('token')))
      return json({})
    }
    if (url.pathname === '/token') {
      if (state.revoked) return json({ error: 'invalid_grant' }, 400)
      const claims = Buffer.from(JSON.stringify(state.account)).toString('base64url')
      return json({
        access_token: 'access',
        expires_in: 3600,
        refresh_token: 'refresh',
        scope: state.scope,
        id_token: `x.${claims}.x`,
      })
    }

    const body = text ? JSON.parse(text) : {}
    const [calendarId, , ...path] = url.pathname.split('/').slice(4).map(decodeURIComponent)
    if (!calendarId) {
      const id = `cal${++count}`
      calendars.set(id, new Map())
      return json({ id })
    }
    if (url.pathname.endsWith(calendarId)) {
      return calendars.has(calendarId) ? json({ id: calendarId }) : fail(404, 'notFound')
    }
    return handleEvents(request, calendarId, path, body)
  }

  return Object.assign(state, { fetch: send as typeof fetch, write })
}
