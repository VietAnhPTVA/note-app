import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Root } from './Root'
import { toKey } from './lib/date'
import { EMPTY_TASK } from './lib/tasks'
import { createFakeApi } from './test-api'

// authClient giữ `fetch` từ lúc import nên phải thay trước đó.
const fetchMock = vi.hoisted(() => (globalThis.fetch = vi.fn<typeof fetch>()))

// jsdom chưa có IndexedDB.
const disk = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  get: async (key: string) => structuredClone(disk.get(key)),
  update: async (key: string, updater: (value: unknown) => unknown) =>
    void disk.set(key, structuredClone(updater(disk.get(key)))),
}))

const button = (name: string) => screen.findByRole('button', { name })

/** Trả lời các đường dẫn auth theo bảng, còn lại (get-session) là chưa đăng nhập. */
function stubAuth(replies: Record<string, () => Response>) {
  fetchMock.mockImplementation(async (input) => {
    const { pathname } = new URL(String(input), window.location.origin)
    return replies[pathname.replace('/api/auth', '')]?.() ?? Response.json(null)
  })
}

afterEach(() => {
  window.history.replaceState(null, '', '/')
  disk.clear()
})

describe('quên mật khẩu', () => {
  it('gửi link tới email đã gõ sẵn ở màn đăng nhập', async () => {
    stubAuth({ '/request-password-reset': () => Response.json({ status: true }) })
    render(<Root />)
    await userEvent.type(await screen.findByLabelText('Email'), 'an@example.com')
    await userEvent.click(await button('Quên mật khẩu?'))
    await userEvent.click(await button('Gửi link'))

    expect((await screen.findByRole('status')).textContent).toContain('Nếu an@example.com đã đăng ký')
    const call = fetchMock.mock.calls.find(([url]) => String(url).includes('request-password-reset'))
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ email: 'an@example.com' })
    await userEvent.click(await button('Quay lại đăng nhập'))
    expect(await button('Đăng nhập')).toBeTruthy()
  })

  it('mở link trong email thì đặt được mật khẩu mới', async () => {
    window.history.replaceState(null, '', '/?reset=abc')
    stubAuth({ '/reset-password': () => Response.json({ status: true }) })
    render(<Root />)
    await userEvent.type(await screen.findByLabelText('Mật khẩu mới'), 'mat-khau-moi{Enter}')
    expect(await screen.findByText('Đã đổi mật khẩu')).toBeTruthy()
  })

  it('link hết hạn thì mời gửi link mới', async () => {
    window.history.replaceState(null, '', '/?reset=cu')
    stubAuth({
      '/reset-password': () => Response.json({ code: 'INVALID_TOKEN' }, { status: 400 }),
    })
    render(<Root />)
    await userEvent.type(await screen.findByLabelText('Mật khẩu mới'), 'mat-khau-moi{Enter}')
    await userEvent.click(await button('Gửi link mới'))
    expect(screen.queryByLabelText('Mật khẩu mới')).toBeNull()
    expect(await button('Gửi link')).toBeTruthy()
  })
})

describe('mất mạng', () => {
  const session = {
    session: { id: 's', userId: 'an', token: 't' },
    user: { id: 'an', name: 'An', email: 'an@example.com' },
  }
  const task = { ...EMPTY_TASK, id: 'mua-qua', title: 'Mua quà', date: toKey(new Date()), time: null }
  const goOnline = () => {
    const fakeApi = createFakeApi({ tasks: [task] })
    fetchMock.mockImplementation(async (input, init) => {
      const { pathname } = new URL(String(input), window.location.origin)
      if (pathname === '/api/auth/get-session') return Response.json(session)
      if (pathname === '/api/auth/sign-out') return Response.json({ success: true })
      return fakeApi(String(input), init)
    })
  }
  const goOffline = () => fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  /** Nạp lại mọi module như khi mở app, vì phiên đăng nhập nằm trong bộ nhớ. */
  const openApp = async () => {
    cleanup()
    vi.resetModules()
    vi.stubGlobal('fetch', fetchMock)
    const { Root: FreshRoot } = await import('./Root')
    render(<FreshRoot />)
  }
  const checkbox = () => screen.findByRole<HTMLInputElement>('checkbox', { name: 'Mua quà' })
  const openOnce = async () => {
    goOnline()
    await openApp()
    await checkbox()
    await waitFor(() => expect(JSON.stringify(disk.get('offline'))).toContain('Mua quà'))
  }

  it('mở lại app vẫn thấy việc, không sửa được, có mạng thì trở lại như thường', async () => {
    await openOnce()
    goOffline()
    await openApp()
    await checkbox()
    expect(await screen.findByText('Đang mất mạng.')).toBeTruthy()

    await userEvent.click(await checkbox())
    expect(await screen.findByText(/nên chưa sửa được/)).toBeTruthy()
    expect((await checkbox()).checked).toBe(false)
    await userEvent.click(await button('Ghi nhanh'))
    expect(screen.queryByRole('dialog')).toBeNull()

    goOnline()
    act(() => void window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(screen.queryByText('Đang mất mạng.')).toBeNull())
    await userEvent.click(await checkbox())
    await waitFor(async () => expect((await checkbox()).checked).toBe(true))
  })

  it('đăng xuất khi mất mạng thì xóa dữ liệu ngay, có mạng thì đăng xuất hẳn', async () => {
    await openOnce()
    goOffline()
    await openApp()
    await checkbox()
    await userEvent.click(await button('Không gian: Cá nhân'))
    await userEvent.click(await button('Đăng xuất'))
    await waitFor(() => expect(disk.get('offline')).toBeUndefined())

    await openApp()
    expect((await screen.findByRole('alert')).textContent).toContain('Đã xóa dữ liệu trên máy này')

    goOnline()
    act(() => void window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(localStorage.getItem('note.signOutPending')).toBeNull())
  })

  it('kho riêng không nằm trong dữ liệu trên máy', async () => {
    goOnline()
    window.history.replaceState(null, '', '/?view=vault')
    await openApp()
    await screen.findAllByText(/mật khẩu chính/i, { selector: 'label' })
    await waitFor(() => expect(JSON.stringify(disk.get('offline'))).toContain('Mua quà'))
    expect(JSON.stringify(disk.get('offline'))).not.toContain('vault')
  })
})
