import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Root } from './Root'

// authClient giữ `fetch` từ lúc import nên phải thay trước đó.
const fetchMock = vi.hoisted(() => (globalThis.fetch = vi.fn<typeof fetch>()))

const button = (name: string) => screen.findByRole('button', { name })

/** Trả lời các đường dẫn auth theo bảng, còn lại (get-session) là chưa đăng nhập. */
function stubAuth(replies: Record<string, () => Response>) {
  fetchMock.mockImplementation(async (input) => {
    const { pathname } = new URL(String(input), window.location.origin)
    return replies[pathname.replace('/api/auth', '')]?.() ?? Response.json(null)
  })
}

afterEach(() => window.history.replaceState(null, '', '/'))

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
