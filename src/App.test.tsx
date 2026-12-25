import { QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { toKey } from './lib/date'
import { createQueryClient } from './lib/query'
import { createFakeApi } from './test-api'
import type { Organization, Task } from './types'

const user = { id: 'an', name: 'An', email: 'an@example.com' }

const organization: Organization = {
  id: 'org',
  name: 'Nhóm A',
  role: 'owner',
  members: [
    { id: 'm-an', userId: 'an', name: 'An', email: 'an@example.com', role: 'owner' },
    { id: 'm-binh', userId: 'binh', name: 'Bình', email: 'binh@example.com', role: 'member' },
  ],
  invitations: [],
}

const createTask = (changes: Partial<Task>): Task => ({
  id: changes.title ?? 'task',
  title: 'Việc',
  date: toKey(new Date()),
  time: null,
  done: false,
  organizationId: null,
  assigneeId: null,
  ...changes,
})

const renderApp = () =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <App user={user} />
    </QueryClientProvider>,
  )
const addTask = async (title: string) => {
  await userEvent.type(await screen.findByLabelText('Tên việc'), `${title}{Enter}`)
  await screen.findByRole('checkbox', { name: title })
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const checkbox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name })
const openOrganization = async () => {
  await userEvent.click(button('Không gian: Cá nhân'))
  await userEvent.click(await screen.findByRole('button', { name: 'Nhóm A' }))
}

afterEach(() => vi.useRealTimers())

describe('App', () => {
  it('tick thì khóa việc, bỏ tick thì mở lại', async () => {
    renderApp()
    await addTask('Ôn thi')

    await userEvent.click(checkbox('Ôn thi'))
    await waitFor(() => expect(checkbox('Ôn thi').checked).toBe(true))
    expect(checkbox('Ôn thi').closest('li')?.dataset.done).toBe('true')
    expect(button('Sửa: Ôn thi').disabled).toBe(true)

    await userEvent.click(checkbox('Ôn thi'))
    await waitFor(() => expect(checkbox('Ôn thi').checked).toBe(false))
    expect(button('Sửa: Ôn thi').disabled).toBe(false)
  })

  it('việc thêm cho ngày mai chỉ hiện ở ngày mai và còn nguyên khi mở lại app', async () => {
    const { unmount } = renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Ngày mai'))
    await addTask('Họp nhóm')
    unmount()

    renderApp()
    await screen.findByLabelText('Tên việc')
    expect(screen.queryByText('Họp nhóm')).toBeNull()
    await userEvent.click(button('Ngày mai'))
    expect(screen.getByText('Họp nhóm')).toBeTruthy()
  })

  it('xóa nhầm thì hoàn tác được', async () => {
    renderApp()
    await addTask('Mua vé')
    await userEvent.click(button('Xóa: Mua vé'))
    await waitFor(() => expect(screen.queryByRole('checkbox')).toBeNull())
    await userEvent.click(button('Hoàn tác'))
    expect(await screen.findByRole('checkbox', { name: 'Mua vé' })).toBeTruthy()
  })

  it('máy chủ không lưu được thì trả lại như cũ và báo lỗi', async () => {
    renderApp()
    await addTask('Ôn thi')
    const fakeApi = fetch
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) =>
      init.method === 'GET' ? fakeApi(url, init) : Response.error(),
    )

    await userEvent.click(checkbox('Ôn thi'))
    expect(await screen.findByText(/Chưa lưu được thay đổi/)).toBeTruthy()
    await waitFor(() => expect(checkbox('Ôn thi').checked).toBe(false))
  })

  it('đến khung giờ đã cài thì nhắc việc chưa xong đúng một lần', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 19, 59, 30) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    renderApp()
    await advance(100)
    fireEvent.change(screen.getByLabelText('Tên việc'), { target: { value: 'Nộp bài' } })
    fireEvent.click(button('Thêm việc'))
    fireEvent.click(button('Nhắc việc'))
    fireEvent.click(button('Thêm khung giờ')) // mặc định 20:00, mỗi ngày
    await advance(100)
    expect(screen.queryByRole('alert')).toBeNull()

    await advance(45_000)
    expect(screen.getByRole('alert').textContent).toContain('Chưa xong 1 việc hôm nay')

    fireEvent.click(button('Đóng nhắc việc'))
    await advance(60_000)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('không gian cá nhân có việc của mình và việc được giao, tổ chức có mọi việc chung', async () => {
    const shared = { organizationId: organization.id }
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        organizations: [organization],
        tasks: [
          createTask({ title: 'Đi chợ' }),
          createTask({ title: 'Làm slide', ...shared, assigneeId: 'm-an' }),
          createTask({ title: 'Đặt phòng', ...shared, assigneeId: 'm-binh' }),
        ],
      }),
    )
    renderApp()
    const titles = () =>
      screen.getAllByRole('checkbox').map((item) => item.closest('li')?.textContent)

    await screen.findByLabelText('Tên việc')
    expect(titles()).toEqual(['Đi chợ', 'Làm slideNhóm A'])
    await openOrganization()
    expect(titles()).toEqual(['Làm slideAn', 'Đặt phòngBình'])
  })

  it('giao việc cho thành viên khi thêm việc trong tổ chức', async () => {
    vi.stubGlobal('fetch', createFakeApi({ organizations: [organization] }))
    renderApp()
    await screen.findByLabelText('Tên việc')
    await openOrganization()

    await userEvent.click(button('Giao cho: Chưa giao'))
    await userEvent.click(button('Bình'))
    await userEvent.type(screen.getByLabelText('Tên việc'), 'Đặt phòng{Enter}')
    const item = (await screen.findByText('Đặt phòng')).closest('li')!
    expect(within(item).getByText('Bình')).toBeTruthy()
  })

  it('chuyển việc lưu trong trình duyệt vào tài khoản', async () => {
    const { organizationId: _o, assigneeId: _a, ...legacy } = createTask({ title: 'Việc cũ' })
    localStorage.setItem('note.tasks', JSON.stringify([legacy]))
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Chuyển vào tài khoản' }))
    expect(await screen.findByRole('checkbox', { name: 'Việc cũ' })).toBeTruthy()
    expect(localStorage.getItem('note.tasks')).toBeNull()
  })

  it('kho riêng chỉ hiện tài khoản khi nhập đúng mật khẩu chính', async () => {
    const send = vi.fn(createFakeApi())
    vi.stubGlobal('fetch', send)
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Kho riêng'))

    await userEvent.type(await screen.findByLabelText('Mật khẩu chính mới'), 'mat-khau-chinh')
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu chính mới'), 'mat-khau-chinh')
    await userEvent.click(button('Tiếp tục'))
    await userEvent.click(await screen.findByLabelText('Tôi đã cất mã khôi phục'))
    await userEvent.click(button('Tạo kho'))

    await userEvent.click(await screen.findByRole('button', { name: 'Thêm tài khoản' }))
    await userEvent.type(screen.getByLabelText('Ứng dụng'), 'Facebook')
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'mat-khau-fb')
    await userEvent.click(button('Lưu'))
    await screen.findByText('Facebook')

    await userEvent.click(button('Khóa kho'))
    expect(screen.queryByText('Facebook')).toBeNull()
    await userEvent.type(screen.getByLabelText('Mật khẩu chính'), 'sai{Enter}')
    await screen.findByText('Mật khẩu chính chưa đúng.')
    await userEvent.clear(screen.getByLabelText('Mật khẩu chính'))
    await userEvent.type(screen.getByLabelText('Mật khẩu chính'), 'mat-khau-chinh{Enter}')
    await screen.findByText('Facebook')

    // Máy chủ không nhận được chữ nào ở dạng đọc được.
    const sent = send.mock.calls.map(([, init]) => String(init?.body)).join()
    for (const secret of ['Facebook', 'mat-khau-fb', 'mat-khau-chinh']) {
      expect(sent).not.toContain(secret)
    }
  }, 30_000)
})
