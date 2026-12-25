import type { GoogleEvent } from './event.ts'

const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created'
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const TIMEOUT_MS = 20_000

export class GoogleError extends Error {
  status: number
  /** Mã lỗi của Google, ví dụ `invalid_grant`. */
  code: string

  constructor(status: number, code: string) {
    super(`Google trả lỗi ${status} ${code}`)
    this.status = status
    this.code = code
  }
}

/** Sự kiện hoặc lịch không còn ở Google. */
export const isGone = (error: unknown) =>
  error instanceof GoogleError && (error.status === 404 || error.status === 410)

interface Options {
  clientId: string
  clientSecret: string
  redirectUri: string
  fetch?: typeof fetch
}

interface TokenResponse {
  access_token: string
  expires_in: number
  refresh_token?: string
  scope: string
  id_token?: string
}

interface EventPage {
  items?: GoogleEvent[]
  nextPageToken?: string
  nextSyncToken?: string
}

export function createGoogleClient({
  clientId,
  clientSecret,
  redirectUri,
  fetch: send = fetch,
}: Options) {
  const request = async <T>(url: string, init: RequestInit): Promise<T> => {
    const response = await send(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
    const text = await response.text()
    if (!response.ok) {
      const error = text.startsWith('{') ? JSON.parse(text).error : undefined
      const code = typeof error === 'string' ? error : (error?.errors?.[0]?.reason ?? '')
      throw new GoogleError(response.status, code)
    }
    return (text ? JSON.parse(text) : undefined) as T
  }

  const requestToken = (params: Record<string, string>) =>
    request<TokenResponse>(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
    })

  /** Các lệnh trên lịch, chạy bằng một access token còn hạn. */
  const openCalendar = (accessToken: string) => {
    const call = <T>(method: string, path: string, body?: object) =>
      request<T>(`${CALENDAR_API}${path}`, {
        method,
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
      })
    const eventsPath = (calendarId: string, eventId?: string) =>
      `/${encodeURIComponent(calendarId)}/events${eventId ? `/${encodeURIComponent(eventId)}` : ''}`

    return {
      createCalendar: (summary: string, timeZone: string) =>
        call<{ id: string }>('POST', '', { summary, timeZone }),
      getCalendar: (calendarId: string) =>
        call<{ id: string }>('GET', `/${encodeURIComponent(calendarId)}`),
      listEvents: (calendarId: string, params: Record<string, string>) =>
        call<EventPage>('GET', `${eventsPath(calendarId)}?${new URLSearchParams(params)}`),
      listInstances: (calendarId: string, eventId: string, params: Record<string, string>) =>
        call<EventPage>(
          'GET',
          `${eventsPath(calendarId, eventId)}/instances?${new URLSearchParams(params)}`,
        ),
      insertEvent: (calendarId: string, event: object) =>
        call<GoogleEvent>('POST', eventsPath(calendarId), event),
      patchEvent: (calendarId: string, eventId: string, event: object) =>
        call<GoogleEvent>('PATCH', eventsPath(calendarId, eventId), event),
      deleteEvent: (calendarId: string, eventId: string) =>
        call<void>('DELETE', eventsPath(calendarId, eventId)),
    }
  }

  return {
    authUrl: (state: string, codeChallenge: string) => {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: `openid email ${CALENDAR_SCOPE}`,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        // Google chỉ chắc chắn trả refresh token khi hỏi quyền lại từ đầu.
        access_type: 'offline',
        prompt: 'consent',
      }).toString()
      return url.href
    },
    exchangeCode: async (code: string, codeVerifier: string) => {
      const tokens = await requestToken({
        grant_type: 'authorization_code',
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      })
      // Nhận thẳng từ Google qua TLS nên không cần kiểm tra chữ ký của id token.
      const claims = JSON.parse(
        Buffer.from(tokens.id_token?.split('.')[1] ?? '', 'base64url').toString() || '{}',
      ) as { sub?: string; email?: string }
      return {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        // Người dùng bỏ tick quyền lịch được ngay trên màn hỏi quyền.
        hasCalendarAccess: tokens.scope.split(' ').includes(CALENDAR_SCOPE),
        googleId: claims.sub,
        email: claims.email ?? '',
      }
    },
    refresh: async (refreshToken: string) => {
      const tokens = await requestToken({ grant_type: 'refresh_token', refresh_token: refreshToken })
      return { accessToken: tokens.access_token, expiresIn: tokens.expires_in }
    },
    revoke: (token: string) =>
      request<unknown>(REVOKE_URL, { method: 'POST', body: new URLSearchParams({ token }) }),
    openCalendar,
  }
}

export type GoogleClient = ReturnType<typeof createGoogleClient>
export type CalendarApi = ReturnType<GoogleClient['openCalendar']>
