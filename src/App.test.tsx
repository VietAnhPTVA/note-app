import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AdminStats, AdminUser } from '../shared/admin'
import App from './App'
import { formatDashed, formatFullDay, shiftDays, toKey, weekdayName } from './lib/date'
import { watchInstall } from './lib/install'
import { EMPTY_TASK } from './lib/tasks'
import { pomodoro } from './lib/pomodoro'
import { createQueryClient } from './lib/query'
import { createFakeApi } from './test-api'
import { stubMatchMedia } from './test-setup'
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
  inviteLink: null,
}

const createTask = (changes: Partial<Task>): Task => ({
  ...EMPTY_TASK,
  id: changes.title ?? 'task',
  title: 'Việc',
  date: toKey(new Date()),
  time: null,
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
const button = (name: string | RegExp, group?: string) =>
  (group ? within(screen.getByRole('group', { name: group })) : screen).getByRole<HTMLButtonElement>(
    'button',
    { name },
  )
const checkbox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name })
const openIdeaCapture = async () => {
  await userEvent.click(button('Ghi nhanh'))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ý tưởng' }))
}
const openOrganization = async () => {
  await userEvent.click(button('Không gian: Cá nhân'))
  await userEvent.click(await screen.findByRole('button', { name: 'Nhóm A' }))
}

// Đồng hồ nằm ngoài React nên còn chạy tiếp từ test trước.
beforeEach(() => void pomodoro.close())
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
    // Mở lại từ đầu, khác với tải lại trang.
    window.history.replaceState(null, '', '/')

    renderApp()
    await screen.findByLabelText('Tên việc')
    expect(screen.queryByRole('checkbox', { name: 'Họp nhóm' })).toBeNull()
    await userEvent.click(button('Ngày mai'))
    expect(checkbox('Họp nhóm')).toBeTruthy()
  })

  it('tải lại trang vẫn ở nguyên trang và ngày đang xem, bấm logo thì về hôm nay', async () => {
    const { unmount } = renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Ngày mai'))
    const tomorrow = screen.getByRole('heading', { level: 1 }).textContent
    await userEvent.click(button('Tuần'))
    unmount()

    renderApp()
    await screen.findByRole('button', { name: 'Tuần sau' })
    expect(button('Tuần').getAttribute('aria-current')).toBe('page')
    await userEvent.click(button('Ngày'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(tomorrow)

    await userEvent.click(button('BusyBamboo'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(tomorrow)
    expect(window.location.search).toBe('')
  })

  it('nút Back lùi về trang trước với đúng ngày đang xem, đổi ngày không thêm bước', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    const steps = window.history.length
    await userEvent.click(button('Ngày mai'))
    const tomorrow = screen.getByRole('heading', { level: 1 }).textContent
    expect(window.history.length).toBe(steps)
    await userEvent.click(button('Học tập'))
    await userEvent.click(button('Tuần'))

    act(() => window.history.back())
    await waitFor(() => expect(button('Học tập').getAttribute('aria-current')).toBe('page'))
    act(() => window.history.back())
    await waitFor(() => expect(button('Ngày').getAttribute('aria-current')).toBe('page'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(tomorrow)
    act(() => window.history.forward())
    await waitFor(() => expect(button('Học tập').getAttribute('aria-current')).toBe('page'))
  })

  it('tải lại trang vẫn ở tổ chức đang mở, không còn trong tổ chức thì về cá nhân', async () => {
    vi.stubGlobal('fetch', createFakeApi({ organizations: [organization] }))
    const { unmount } = renderApp()
    await screen.findByLabelText('Tên việc')
    await openOrganization()
    await userEvent.click(button('Thành viên'))
    unmount()

    const { unmount: unmountMembers } = renderApp()
    await screen.findByRole('button', { name: 'Không gian: Nhóm A' })
    expect(button('Thành viên').getAttribute('aria-current')).toBe('page')
    unmountMembers()

    vi.stubGlobal('fetch', createFakeApi())
    renderApp()
    await screen.findByLabelText('Tên việc')
    expect(button('Không gian: Cá nhân')).toBeTruthy()
    expect(window.location.search).toBe('')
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

  it('tạo nhãn ngay trong form thì việc mới gắn luôn nhãn đó, xóa nhãn thì việc vẫn còn', async () => {
    renderApp()
    await userEvent.click(await screen.findByLabelText('Tên việc'))
    await userEvent.click(button('Nhãn: Chọn nhãn'))
    await userEvent.click(button('Thêm nhãn'))
    await userEvent.type(screen.getByLabelText('Tên nhãn'), 'công việc')
    await userEvent.click(button('Tạo nhãn'))
    expect(await screen.findByText('Đã có nhãn tên này')).toBeTruthy()
    await userEvent.clear(screen.getByLabelText('Tên nhãn'))
    await userEvent.type(screen.getByLabelText('Tên nhãn'), 'Sức khỏe{Enter}')
    await screen.findByRole('button', { name: 'Nhãn: Sức khỏe' })
    // Lưu nhãn không được gửi luôn form của việc.
    expect(screen.queryByRole('checkbox')).toBeNull()
    await addTask('Chạy bộ')
    const row = () => within(checkbox('Chạy bộ').closest('li')!)
    expect(row().getByText('Sức khỏe')).toBeTruthy()

    await userEvent.click(button('Cài đặt'))
    await userEvent.click(button('Nhãn'))
    await userEvent.click(button('Xóa nhãn Sức khỏe'))
    await userEvent.click(button('Xóa nhãn'))
    await waitFor(() => expect(screen.queryByText('Sức khỏe')).toBeNull())
    await userEvent.click(button('Ngày'))
    expect(row().queryByText('Sức khỏe')).toBeNull()
  })

  it('việc lặp lại: tick hôm nay không ảnh hưởng ngày mai, xóa được riêng một lần', async () => {
    renderApp()
    await userEvent.click(await screen.findByLabelText('Tên việc'))
    await userEvent.click(button('Ưu tiên, lặp lại, mô tả, checklist'))
    await userEvent.click(button('Lặp lại: Không lặp'))
    await userEvent.click(button('Hằng ngày'))
    await addTask('Tập thể dục')
    await userEvent.click(checkbox('Tập thể dục'))
    await waitFor(() => expect(checkbox('Tập thể dục').checked).toBe(true))

    await userEvent.click(button('Ngày mai'))
    expect(checkbox('Tập thể dục').checked).toBe(false)
    await userEvent.click(button('Xóa: Tập thể dục'))
    await userEvent.click(button('Xóa'))
    await waitFor(() => expect(screen.queryByRole('checkbox')).toBeNull())

    await userEvent.click(button('Ngày sau'))
    expect(checkbox('Tập thể dục')).toBeTruthy()
  })

  it('lặp hằng tuần thì bấm chọn được nhiều thứ, câu gõ vào cũng bật sẵn các thứ', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28, 9), toFake: ['Date'] })
    renderApp()
    const title = await screen.findByLabelText('Tên việc')
    await userEvent.click(title)
    await userEvent.click(button('Ưu tiên, lặp lại, mô tả, checklist'))
    await userEvent.click(button('Lặp lại: Không lặp'))
    await userEvent.click(button('Hằng tuần'))
    const days = 'Lặp vào các thứ'
    const picked = () =>
      within(screen.getByRole('group', { name: days }))
        .getAllByRole('button', { pressed: true })
        .map((item) => item.textContent)
    expect(picked()).toEqual(['T2'])

    // Không bỏ được thứ cuối cùng, còn đổi hẳn sang thứ khác thì ngày bắt đầu dời theo.
    await userEvent.click(button('Thứ hai', days))
    expect(picked()).toEqual(['T2'])
    await userEvent.click(button('Thứ năm', days))
    await userEvent.click(button('Thứ hai', days))
    expect(picked()).toEqual(['T5'])
    expect(screen.getByText('Bắt đầu thứ năm, 31/12')).toBeTruthy()
    await userEvent.click(button('Thứ hai', days))
    await userEvent.type(title, 'Tập gym{Enter}')
    await screen.findByRole('checkbox', { name: 'Tập gym' })
    expect(screen.getByText('T2, T5 hằng tuần')).toBeTruthy()

    await userEvent.type(title, 'thứ 3, 5, 7 học tiếng Anh')
    expect(picked()).toEqual(['T3', 'T5', 'T7'])
  })

  it('việc có giờ thì chọn được mức nhắc riêng, bỏ giờ thì mức nhắc cũng bỏ', async () => {
    vi.stubGlobal(
      'fetch',
      createFakeApi({ tasks: [createTask({ title: 'Đi khám', time: '23:30' }), createTask({ title: 'Đi chợ' })] }),
    )
    renderApp()
    await screen.findByRole('checkbox', { name: 'Đi khám' })
    await userEvent.click(button('Sửa: Đi chợ'))
    expect(screen.queryByRole('button', { name: /^Nhắc: / })).toBeNull()
    await userEvent.click(button('Hủy'))

    await userEvent.click(button('Sửa: Đi khám'))
    await userEvent.click(button('Nhắc: Nhắc trước 10 phút'))
    await userEvent.click(button(/^Nhắc trước 1 tiếng/))
    await userEvent.click(button('Lưu'))
    const row = checkbox('Đi khám').closest('li')!
    await within(row).findByText('Nhắc trước 1 tiếng')

    await userEvent.click(button('Sửa: Đi khám'))
    await userEvent.clear(screen.getAllByLabelText('Giờ').at(-1)!)
    await userEvent.click(button('Lưu'))
    await waitFor(() => expect(screen.queryByText('Nhắc trước 1 tiếng')).toBeNull())
  })

  it('sửa việc lặp lại từ lần này trở đi thì các lần trước giữ nguyên', async () => {
    vi.stubGlobal(
      'fetch',
      createFakeApi({ tasks: [createTask({ title: 'Học từ vựng', repeat: 'daily' })] }),
    )
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Ngày mai'))
    await userEvent.click(button('Sửa: Học từ vựng'))
    const title = screen.getAllByLabelText('Tên việc')[1]
    await userEvent.clear(title)
    await userEvent.type(title, 'Học ngữ pháp')
    await userEvent.click(screen.getByLabelText('Từ lần này trở đi'))
    await userEvent.click(button('Lưu'))

    expect(await screen.findByRole('checkbox', { name: 'Học ngữ pháp' })).toBeTruthy()
    await userEvent.click(button('Hôm nay'))
    expect(checkbox('Học từ vựng')).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: 'Học ngữ pháp' })).toBeNull()
  })

  it('Sắp tới chỉ có việc sau ngày đang xem, ghi đủ năm, điện thoại hết việc thì ẩn', async () => {
    stubMatchMedia(false)
    const today = toKey(new Date())
    const [tomorrow, later] = [shiftDays(today, 1), shiftDays(today, 3)]
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        tasks: [
          createTask({ title: 'Họp team', date: tomorrow }),
          createTask({ title: 'Tập thể dục', date: later }),
        ],
      }),
    )
    renderApp()
    const upcoming = within(await screen.findByRole('region', { name: 'Sắp tới' }))
    expect(upcoming.getByText('Họp team')).toBeTruthy()
    expect(upcoming.getByText('Ngày mai')).toBeTruthy()
    expect(upcoming.queryByText(formatDashed(tomorrow))).toBeNull()
    expect(upcoming.getByText(formatDashed(later))).toBeTruthy()

    await userEvent.click(button('Ngày mai'))
    expect(upcoming.queryByText('Họp team')).toBeNull()
    await userEvent.click(button(`Mở ${formatFullDay(later)}`))
    expect(screen.queryByRole('region', { name: 'Sắp tới' })).toBeNull()
  })

  it('kéo việc sang ngày khác rồi hoàn tác', async () => {
    vi.stubGlobal('fetch', createFakeApi({ tasks: [createTask({ title: 'Mua vé' })] }))
    renderApp()
    const item = (await screen.findByRole('checkbox', { name: 'Mua vé' })).closest('li')!
    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
    }
    const day = screen
      .getAllByRole('button', { name: /^Ngày \d+ tháng/ })
      .at(-1)!
    fireEvent.dragStart(item, { dataTransfer })
    fireEvent.drop(day, { dataTransfer })
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Mua vé' })).toBeNull())
    await userEvent.click(button('Hoàn tác'))
    expect(await screen.findByRole('checkbox', { name: 'Mua vé' })).toBeTruthy()
  })

  it('lưới tuần: thêm việc vào đúng ngày giờ, thả sang ô khác thì đổi cả giờ', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Tuần'))
    const [slot] = screen.getAllByRole('button', { name: /^Thêm việc Thứ hai.* lúc 09:00$/ })
    await userEvent.click(slot)
    await userEvent.type(screen.getByLabelText('Tên việc'), 'Học Toán{Enter}')
    // Trang tuần có cả lưới và danh sách, CSS chỉ hiện một.
    const [item] = await screen.findAllByRole('checkbox', { name: 'Học Toán' })
    expect(slot.parentElement?.contains(item)).toBe(true)

    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
    }
    const target = screen.getByRole('button', { name: /^Thêm việc Thứ ba.* lúc 14:00$/ })
    fireEvent.dragStart(item.parentElement!, { dataTransfer })
    fireEvent.drop(target.parentElement!, { dataTransfer })
    await waitFor(() => expect(target.parentElement?.textContent).toBe('Học Toán14:00'))
  })

  it('gõ một câu có ngày giờ thì xem trước, thêm vào đúng ngày và mở được ngày đó', async () => {
    renderApp()
    const title = await screen.findByLabelText<HTMLInputElement>('Tên việc')
    await userEvent.type(title, 'mai 3h chiều nộp báo cáo')
    expect(screen.getByText('Nộp báo cáo')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Giờ').value).toBe('15:00')
    await userEvent.type(title, '{Enter}')
    expect(title.value).toBe('')
    await userEvent.click(await screen.findByRole('button', { name: 'Xem' }))
    expect(await screen.findByRole('checkbox', { name: 'Nộp báo cáo' })).toBeTruthy()
    expect(button('Ngày mai').getAttribute('aria-pressed')).toBe('true')
  })

  it('ghi nhanh: giữ nguyên câu, và ô Giờ sửa sau thì thắng giờ trong câu', async () => {
    renderApp()
    const title = await screen.findByLabelText('Tên việc')
    const time = () => screen.getByLabelText<HTMLInputElement>('Giờ')
    await userEvent.type(title, 'hôm nay 23h đọc sách')
    await userEvent.clear(time())
    await userEvent.type(time(), '22:30')
    await userEvent.type(title, ' hay{Enter}')
    const item = await screen.findByRole('checkbox', { name: 'Đọc sách hay' })
    expect(item.closest('li')?.textContent).toContain('22:30')

    await userEvent.type(title, 'mai 3h họp')
    await userEvent.click(button('Giữ nguyên cả câu'))
    expect(time().value).toBe('')
    await userEvent.type(title, '{Enter}')
    expect(await screen.findByRole('checkbox', { name: 'mai 3h họp' })).toBeTruthy()
  })

  it('ghi nhanh: chọn lại ngày app tách nhầm thì dùng ngày vừa chọn', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 21, 9, 0), shouldAdvanceTime: true })
    renderApp()
    await userEvent.type(await screen.findByLabelText('Tên việc'), 'mai 3h chiều nộp báo cáo')
    await userEvent.click(button('Ngày làm: Ngày mai'))
    await userEvent.click(within(screen.getByRole('region', { name: 'Thêm việc' })).getByRole('button', { name: 'Ngày 24 tháng 12' }))
    expect(button('Ngày làm: Thứ năm, 24/12')).toBeTruthy()
    await userEvent.type(screen.getByLabelText('Tên việc'), '{Enter}')
    await userEvent.click(button(/^Thứ năm 24, xong 0 trên 1 việc$/))
    expect(checkbox('Nộp báo cáo').closest('li')?.textContent).toContain('15:00')
  })

  it('vườn tre: xong việc tiếp theo thì tre mọc thêm đốt và hiện việc sau đó', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 21, 15, 20), shouldAdvanceTime: true })
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        tasks: [
          createTask({ title: 'Họp', time: '09:00' }),
          createTask({ title: 'Nộp báo cáo', time: '16:30' }),
          createTask({ title: 'Đi chợ' }),
        ],
      }),
    )
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Còn 3 việc' })).toBeTruthy()
    expect(screen.getByText('còn 1 giờ 10 phút')).toBeTruthy()
    await userEvent.click(button('Đã xong: Nộp báo cáo'))
    expect(await screen.findByRole('button', { name: 'Thứ hai 21, xong 1 trên 3 việc' })).toBeTruthy()
    // Hết việc có giờ sắp tới thì tới việc không đặt giờ, việc đã qua giờ nằm sau cùng.
    await userEvent.click(button('Đã xong: Đi chợ'))
    expect(await screen.findByText('đã qua giờ')).toBeTruthy()
    await userEvent.click(button('Đã xong: Họp'))
    expect(await screen.findByRole('heading', { name: 'Đã hoàn thành việc trong ngày' })).toBeTruthy()
    expect(screen.queryByText(/^Đã xong cả/)).toBeNull()
  })

  it('việc quá hạn gộp một dòng, chuyển hết sang hôm nay thì hoàn tác được', async () => {
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        tasks: [
          createTask({ title: 'Trả sách', date: '2020-01-01' }),
          createTask({ title: 'Mua thuốc', date: '2020-01-02' }),
        ],
      }),
    )
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: /^2 việc quá hạn/ }))
    await userEvent.click(button('Chuyển hết sang hôm nay'))
    expect(await screen.findByRole('heading', { name: 'Còn 2 việc' })).toBeTruthy()
    await userEvent.click(button('Hoàn tác'))
    expect(await screen.findByRole('button', { name: /^2 việc quá hạn/ })).toBeTruthy()
  })

  it('điện thoại: thêm việc bằng bảng trượt, bấm vào việc để dời sang mai, sửa hoặc xóa', async () => {
    stubMatchMedia(false)
    renderApp()
    const dialog = () => within(screen.getByRole('dialog'))
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm việc' }))
    await userEvent.type(dialog().getByLabelText('Tên việc'), 'Ôn thi')
    // Lỡ đóng bảng thì câu đang gõ vẫn còn.
    await userEvent.click(dialog().getByRole('button', { name: 'Đóng' }))
    await userEvent.click(button('Thêm việc'))
    await userEvent.type(dialog().getByLabelText('Tên việc'), ' Toán{Enter}')
    await screen.findByRole('checkbox', { name: 'Ôn thi Toán' })
    expect(screen.queryByRole('dialog')).toBeNull()

    await userEvent.click(button('Mở việc: Ôn thi Toán'))
    await userEvent.click(dialog().getByRole('button', { name: 'Ngày mai xử lý' }))
    await waitFor(() => expect(screen.queryByRole('checkbox')).toBeNull())
    await userEvent.click(button('Hoàn tác'))
    await screen.findByRole('checkbox', { name: 'Ôn thi Toán' })

    await userEvent.click(button('Mở việc: Ôn thi Toán'))
    await userEvent.click(dialog().getByRole('button', { name: 'Sửa' }))
    await userEvent.type(dialog().getByLabelText('Tên việc'), ' A1{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Mở việc: Ôn thi Toán A1' }))
    await userEvent.click(dialog().getByRole('button', { name: 'Xóa việc' }))
    await waitFor(() => expect(screen.queryByRole('checkbox')).toBeNull())
  })

  it('hết giờ tập trung thì báo và sang nghỉ, dù đang ở trang khác', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 9, 0) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    renderApp()
    await advance(100)
    fireEvent.click(button('Vườn tập trung'))
    fireEvent.click(button('Bắt đầu'))
    await advance(60_000)
    expect(screen.getByRole('timer').textContent).toBe('24:00')
    fireEvent.click(button('Tháng'))
    await advance(24 * 60_000 + 100)
    expect(screen.getByText(/Hết phiên tập trung/)).toBeTruthy()
    fireEvent.click(button('Vườn tập trung'))
    expect(screen.getByText('Phiên thứ 1 hôm nay')).toBeTruthy()
    expect(screen.getByText('1 phiên, 25 phút')).toBeTruthy()
    fireEvent.click(button('Nghỉ 5 phút'))
    expect(screen.getByText('Nghỉ ngắn')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('05:00')
  })

  it('Làm ngay: mở Vườn tập trung với việc chọn sẵn, đang dở việc khác thì hỏi trước', async () => {
    const [report, slides] = ['Báo cáo', 'Làm slide'].map((title) =>
      createTask({ title, date: '2026-12-25' }),
    )
    vi.stubGlobal('fetch', createFakeApi({ tasks: [report, slides] }))
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 9, 0) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    const startTask = (title: string) => {
      fireEvent.click(button('Ngày'))
      fireEvent.click(screen.getAllByRole('button', { name: `Làm ngay: ${title}` })[0])
    }
    const pressed = (name: RegExp) => button(name).getAttribute('aria-pressed')
    renderApp()
    await advance(100)

    startTask('Báo cáo')
    expect(screen.getByRole('heading', { name: 'Vườn tập trung' })).toBeTruthy()
    expect(pressed(/^Báo cáo/)).toBe('true')
    expect(screen.getByRole('timer').textContent).toBe('25:00')
    fireEvent.click(button('Bắt đầu'))
    await advance(9 * 60_000)

    startTask('Báo cáo')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('timer').textContent).toBe('16:00')

    startTask('Làm slide')
    fireEvent.click(button('Hủy'))
    fireEvent.click(button(/^Vườn tập trung/))
    expect(screen.getByRole('timer').textContent).toBe('16:00')

    startTask('Làm slide')
    fireEvent.click(button('Dừng và chuyển việc'))
    expect(screen.getByText('Đã cộng 9 phút cho “Báo cáo”')).toBeTruthy()
    expect(pressed(/^Làm slide/)).toBe('true')
    expect(screen.getByRole('timer').textContent).toBe('25:00')

    // Đang nghỉ thì thôi nghỉ, không hỏi.
    fireEvent.click(button('Bắt đầu'))
    await advance(25 * 60_000 + 100)
    startTask('Báo cáo')
    expect(pressed(/^Báo cáo/)).toBe('true')
    expect(screen.getByText('Sẵn sàng cho phiên thứ 2')).toBeTruthy()
  })

  it('tự nhập số phút tập trung, số quá lớn thì về mức tối đa, để trống thì giữ số cũ', async () => {
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Vườn tập trung' }))
    const focus = screen.getByLabelText<HTMLInputElement>('Tập trung', { selector: 'input' })
    const rest = screen.getByLabelText<HTMLInputElement>('Nghỉ', { selector: 'input' })
    const values = () => [focus.value, rest.value, screen.getByRole('timer').textContent]

    await userEvent.type(focus, '3{Enter}')
    expect(values()).toEqual(['3', '1', '03:00'])
    await userEvent.click(button('Nghỉ: thêm 1 phút'))
    expect(values()).toEqual(['3', '2', '03:00'])
    await userEvent.type(focus, '999{Enter}')
    expect(values()).toEqual(['180', '36', '180:00'])
    await userEvent.clear(focus)
    await userEvent.tab()
    expect(focus.value).toBe('180')
    await userEvent.click(button('10 phút'))
    expect(values()).toEqual(['10', '2', '10:00'])
  })

  it('xong phiên thì hỏi việc đã xong chưa, trả lời rồi thì tick việc, thống kê ghi đủ', async () => {
    const task = createTask({ title: 'Viết báo cáo' })
    vi.stubGlobal('fetch', createFakeApi({ tasks: [{ ...task, date: '2026-12-25' }] }))
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 9, 0) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    renderApp()
    await advance(100)
    fireEvent.click(button('Vườn tập trung'))
    fireEvent.click(button(/^Viết báo cáo/))
    fireEvent.click(button('Bắt đầu'))
    await advance(10 * 60_000)
    fireEvent.click(button('Đặt lại'))
    expect(screen.getByText(/Đã cộng 10 phút vào hôm nay/)).toBeTruthy()
    expect(screen.getByText('Chưa đủ phiên, 10 phút')).toBeTruthy()

    fireEvent.click(button('Bắt đầu'))
    await advance(25 * 60_000 + 100)
    expect(screen.getByText('Đã lưu cho việc: Viết báo cáo')).toBeTruthy()
    fireEvent.click(button('Đã xong'))
    await advance(100)
    expect(screen.getByText('Đã tick xong việc này.')).toBeTruthy()
    expect(screen.getByText('1 phiên, 35 phút')).toBeTruthy()

    fireEvent.click(button('Thống kê'))
    fireEvent.click(button('Tập trung', 'Thống kê về'))
    expect(screen.getByRole('progressbar', { name: 'Thời gian cho Viết báo cáo' })).toBeTruthy()
    for (const title of ['Hôm nay', 'Tuần này', 'Tháng này', 'Tuần nhiều nhất']) {
      const card = screen.getByRole('heading', { level: 3, name: title }).closest('li')
      expect(card?.textContent).toContain('35 phút')
    }
  })

  it('menu: Ngày đứng đầu, nhóm đóng mở được và nhớ cho lần sau', async () => {
    const { unmount } = renderApp()
    await screen.findByLabelText('Tên việc')
    const names = () =>
      within(screen.getByRole('navigation', { name: 'Menu' }))
        .getAllByRole('button')
        .map((item) => item.textContent)
    expect(names().slice(0, 5)).toEqual(['Ngày', 'Lịch', 'Tuần', 'Tháng', 'Năm'])

    await userEvent.click(button('Lịch'))
    await userEvent.click(button('Cài đặt'))
    unmount()
    renderApp()
    await screen.findByLabelText('Tên việc')
    expect(names().slice(0, 3)).toEqual(['Ngày', 'Lịch', 'Học tập'])
    expect(names().slice(-4)).toEqual(['Nhắc việc', 'Google Calendar', 'Tài khoản', 'Góp ý'])
  })

  it('điện thoại: Lịch đổi được Tuần, Tháng, Năm và nhớ trang vừa xem; mục khác nằm trong Thêm', async () => {
    stubMatchMedia(false)
    renderApp()
    await screen.findByRole('button', { name: 'Thêm việc' })
    const pressed = (name: string) => button(name).getAttribute('aria-pressed')

    await userEvent.click(button('Lịch'))
    expect(pressed('Tháng')).toBe('true')
    await userEvent.click(button('Tuần'))
    await userEvent.click(button('Ngày'))
    await userEvent.click(button('Lịch'))
    expect(pressed('Tuần')).toBe('true')

    await userEvent.click(button('Menu'))
    await userEvent.click(button('Nhắc việc'))
    expect(screen.getByRole('heading', { name: 'Nhắc việc' })).toBeTruthy()
    expect(button('Menu').getAttribute('aria-current')).toBe('page')
    expect(screen.queryByRole('button', { name: 'Tuần' })).toBeNull()
  })

  it('ghi chú nhanh tự lưu theo ngày', async () => {
    renderApp()
    const note = await screen.findByLabelText<HTMLTextAreaElement>('Ghi chú nhanh')
    await waitFor(() => expect(note.disabled).toBe(false))
    await userEvent.type(note, 'Mang laptop')
    // Rời ngày ngay, chưa kịp tới lúc tự lưu.
    await userEvent.click(button('Ngày mai'))
    expect(screen.getByLabelText<HTMLTextAreaElement>('Ghi chú nhanh').value).toBe('')
    await userEvent.click(button('Hôm nay'))
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLTextAreaElement>('Ghi chú nhanh').value).toBe('Mang laptop'),
    )
  })

  it('dọn dẹp công việc cuối ngày: chọn nhiều việc, hoàn tác cả nhóm, xong thì ghi việc cho mai', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 21, 30), shouldAdvanceTime: true })
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        organizations: [organization],
        tasks: [
          createTask({ title: 'Trả sách', date: '2026-12-20', postponedCount: 3 }),
          createTask({ title: 'Nộp báo cáo', time: '15:00' }),
          createTask({ title: 'Mua đồ' }),
          createTask({ title: 'Tập thể dục', date: '2026-12-20', repeat: 'daily' }),
          createTask({ title: 'Việc nhóm', organizationId: 'org', assigneeId: 'm-an' }),
          createTask({ title: 'Thi', exam: { duration: 90, room: '', seat: '' } }),
        ],
      }),
    )
    renderApp()
    await screen.findByText('3 việc cá nhân hôm nay và 1 việc quá hạn chưa xong')
    await userEvent.click(button('Dọn dẹp công việc'))
    const tick = (name: string) => userEvent.click(screen.getByRole('checkbox', { name }))
    const names = () =>
      screen.queryAllByRole('checkbox').map((item) => item.getAttribute('aria-label') ?? 'Chọn tất cả')
    const tomorrow = () => screen.getByRole('region', { name: 'Việc ngày mai' }).textContent
    const all = ['Chọn tất cả', 'Trả sách', 'Nộp báo cáo', 'Mua đồ', 'Tập thể dục']

    await screen.findByText('Còn 4 việc chưa xong')
    expect(names()).toEqual(all)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ngày mai xử lý' }).disabled).toBe(true)

    // Việc hằng ngày thì mai đã có lần mới, nên chỉ bỏ qua hôm nay chứ không dời.
    await tick('Tập thể dục')
    expect(button('Bỏ qua hôm nay')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ngày mai xử lý' })).toBeNull()
    await tick('Nộp báo cáo')
    expect(screen.getByText(/^Đã chọn 2 việc. Việc hằng ngày thì bỏ qua/)).toBeTruthy()
    await userEvent.click(button('Ngày mai xử lý'))
    await screen.findByText('Đã quyết định 2 trên 4 việc')
    expect(names()).toEqual(['Chọn tất cả', 'Trả sách', 'Mua đồ'])
    expect(tomorrow()).toContain('Nộp báo cáo')
    expect(tomorrow()?.match(/Tập thể dục/g)).toHaveLength(1)

    await userEvent.click(button('Hoàn tác 2 việc vừa rồi'))
    await screen.findByText('Đã chọn 2 việc', { exact: false })
    expect(names()).toEqual(all)
    expect(tomorrow()).not.toContain('Nộp báo cáo')
    await userEvent.click(button('Đã xong'))

    await tick('Chọn tất cả')
    await userEvent.click(button('Xóa 2 việc'))
    await screen.findByText('Đã quyết định xong 4 việc')
    await userEvent.click(button('Hoàn tác 2 việc vừa rồi'))
    await tick('Trả sách')
    await userEvent.click(button('Chọn ngày khác'))
    await userEvent.click(screen.getByRole('button', { name: 'Ngày 31 tháng 12' }))
    await userEvent.click(button('Dời sang thứ năm, 31 tháng 12'))
    expect(names()).toEqual(['Trả sách'])

    expect(screen.getByText(/^Đã dời 3 lần/)).toBeTruthy()
    await userEvent.click(button('Chia nhỏ, làm bước đầu'))
    await userEvent.type(screen.getByLabelText(/^Bước đầu tiên/), 'Tìm lại sách{Enter}')

    expect(await screen.findByText('Đã quyết định xong 4 việc')).toBeTruthy()
    expect(tomorrow()).toContain('Trả sách')
    await userEvent.type(screen.getByLabelText('Tên việc'), '8h gọi khách{Enter}')
    await waitFor(() => expect(tomorrow()).toContain('08:00Gọi khách'))
  })

  it('đổi giờ dọn dẹp thì thẻ hiện theo giờ mới, tắt thì không hiện', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 19, 0), shouldAdvanceTime: true })
    vi.stubGlobal('fetch', createFakeApi({ tasks: [createTask({ title: 'Nộp báo cáo' })] }))
    renderApp()
    await screen.findByRole('checkbox', { name: 'Nộp báo cáo' })
    expect(screen.queryByText('1 việc hôm nay chưa xong')).toBeNull()

    const openSettings = async () => {
      await userEvent.click(button('Nhắc việc'))
      return screen.getByRole('switch', { name: 'Dọn dẹp công việc' })
    }
    await userEvent.click(button('Cài đặt'))
    await openSettings()
    await userEvent.clear(screen.getByLabelText('Giờ dọn dẹp'))
    await userEvent.type(screen.getByLabelText('Giờ dọn dẹp'), '18:30')
    await userEvent.click(button('Ngày'))
    expect(await screen.findByText('1 việc hôm nay chưa xong')).toBeTruthy()

    await userEvent.click(await openSettings())
    await userEvent.click(button('Ngày'))
    await screen.findByRole('checkbox', { name: 'Nộp báo cáo' })
    expect(screen.queryByText('1 việc hôm nay chưa xong')).toBeNull()
  })

  it('mở từ thông báo vào sáng hôm sau thì chỉ dọn dẹp công việc quá hạn, và làm trong hôm nay', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 7, 0), shouldAdvanceTime: true })
    window.history.replaceState(null, '', '/?view=review')
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        tasks: [createTask({ title: 'Trả sách', date: '2026-12-24' }), createTask({ title: 'Mua đồ' })],
      }),
    )
    renderApp()
    await screen.findByText('Còn 1 việc chưa xong')
    await userEvent.click(button('Làm hôm nay'))
    expect(await screen.findByText('Đã quyết định xong 1 việc')).toBeTruthy()
    await userEvent.click(button('Ngày'))
    expect(await screen.findByRole('checkbox', { name: 'Trả sách' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Quá hạn' })).toBeNull()
  })

  it('ghi việc từ trang khác, đổi sang ý tưởng rồi quay lại vẫn còn câu đang gõ', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Thống kê'))
    await userEvent.click(button('Ghi nhanh'))
    await userEvent.type(screen.getByLabelText('Tên việc'), 'mai 3h chiều gọi thợ')
    const dialog = () => within(screen.getByRole('dialog'))
    await userEvent.click(dialog().getByRole('button', { name: 'Ý tưởng' }))
    expect(screen.getByLabelText<HTMLInputElement>('Ý tưởng').value).toBe('mai 3h chiều gọi thợ')
    await userEvent.click(dialog().getByRole('button', { name: 'Việc' }))
    expect(screen.getByText('Gọi thợ')).toBeTruthy()
    await userEvent.type(screen.getByLabelText('Tên việc'), '{Enter}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Xem' }))
    expect(await screen.findByRole('checkbox', { name: 'Gọi thợ' })).toBeTruthy()
  })

  it('đổi giữa việc và ý tưởng thì focus nằm ở ô nhập, không ở lại thanh chọn', async () => {
    const { showModal } = HTMLDialogElement.prototype
    // Trình duyệt thật tự focus nút đầu tiên khi mở hộp thoại.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
      this.querySelector<HTMLElement>('button, input')?.focus()
    }
    try {
      renderApp()
      await screen.findByLabelText('Tên việc')
      await userEvent.click(button('Thống kê'))
      await userEvent.click(button('Ghi nhanh'))
      expect(document.activeElement).toBe(screen.getByLabelText('Tên việc'))
      const dialog = within(screen.getByRole('dialog'))
      await userEvent.click(dialog.getByRole('button', { name: 'Ý tưởng' }))
      expect(document.activeElement).toBe(screen.getByLabelText('Ý tưởng'))
    } finally {
      HTMLDialogElement.prototype.showModal = showModal
    }
  })

  it('trang chưa có dữ liệu thì hiện khóm tre, có rồi thì không', async () => {
    const { container } = renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Ý tưởng'))
    await screen.findByText(/Chưa có ý tưởng nào/)
    expect(container.querySelector('.empty-bamboo')).toBeTruthy()
    await openIdeaCapture()
    await userEvent.type(screen.getByLabelText('Ý tưởng'), 'Làm kênh dạy React{Enter}')
    await waitFor(() => expect(container.querySelector('.empty-bamboo')).toBeNull())
  })

  it('ghi nhanh ý tưởng, thêm bước rồi lên lịch thành việc, tick ở đâu cũng khớp', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    await openIdeaCapture()
    await userEvent.type(screen.getByLabelText('Ý tưởng'), 'Làm kênh dạy React{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Mở' }))

    await userEvent.type(await screen.findByLabelText('Bước mới'), 'Quay thử{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Lên lịch: Quay thử' }))
    expect(screen.getByLabelText<HTMLInputElement>('Tên việc').value).toBe('Quay thử')
    await userEvent.click(button('Thêm việc'))

    await userEvent.click(await screen.findByRole('button', { name: /^Mở ngày của việc/ }))
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quay thử' }))
    await userEvent.click(button('Ý tưởng'))
    await waitFor(() => expect(checkbox('Quay thử').checked).toBe(true))
    expect(screen.getByText('Đã làm hết các bước')).toBeTruthy()
    const status = within(screen.getByRole('group', { name: 'Trạng thái' }))
    expect(status.getByRole('button', { name: 'Đang làm' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
  })

  it('ý tưởng ở màn rộng: chi tiết nằm cột bên, đổi trạng thái không nhảy sang ý tưởng khác', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    for (const title of ['Bán ebook', 'Làm kênh']) {
      await openIdeaCapture()
      await userEvent.type(screen.getByLabelText('Ý tưởng'), `${title}{Enter}`)
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }
    await userEvent.click(button('Ý tưởng'))
    await userEvent.click(await screen.findByRole('button', { name: /^Bán ebook/ }))
    await userEvent.type(screen.getByLabelText('Bước mới'), 'Viết dàn ý')
    await userEvent.click(button(/^Làm kênh/))
    expect(screen.getByLabelText<HTMLInputElement>('Bước mới').value).toBe('')

    const status = within(screen.getByRole('group', { name: 'Trạng thái' }))
    await userEvent.click(status.getByRole('button', { name: 'Đã xong' }))
    expect(screen.getByRole('heading', { name: 'Làm kênh' })).toBeTruthy()

    await userEvent.click(button(/^Bán ebook/))
    expect(screen.getByLabelText<HTMLInputElement>('Bước mới').value).toBe('Viết dàn ý')
  })

  it('thêm môn thì có buổi học trong ngày, thêm lịch thi của môn thì thành việc', async () => {
    const today = new Date().getDay()
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Học tập'))
    await userEvent.click(button('Thêm môn học'))
    await userEvent.type(screen.getByLabelText('Tên môn'), 'Giải tích')
    await userEvent.click(button('Thứ: Thứ hai'))
    await userEvent.click(button(weekdayName(today)))
    await userEvent.type(screen.getByLabelText('Từ'), '9h30')
    await userEvent.type(screen.getByLabelText('Đến'), '7h')
    const dialog = within(screen.getByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Thêm môn' }))
    expect(await screen.findByText('Buổi 1: giờ kết thúc phải sau giờ bắt đầu')).toBeTruthy()
    await userEvent.clear(screen.getByLabelText('Đến'))
    await userEvent.type(screen.getByLabelText('Đến'), '11h')
    await userEvent.click(dialog.getByRole('button', { name: 'Thêm môn' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    // Loại đã chọn ở menu Thêm nên trong form không có công tắc để đổi nhầm.
    const addExam = async () => {
      await userEvent.click(button('Thêm vào Học tập'))
      const [option] = screen.getAllByRole('button', { name: 'Thêm lịch thi' })
      await userEvent.click(option)
    }
    await addExam()
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Deadline' })).toBeNull()
    await userEvent.clear(screen.getByLabelText('Tên kỳ thi'))
    await userEvent.type(screen.getByLabelText('Tên kỳ thi'), 'Thi thử{Enter}')
    expect(await screen.findByRole('checkbox', { name: 'Thi thử' })).toBeTruthy()

    // Môn vừa thêm đang mở nên được chọn sẵn.
    await addExam()
    await userEvent.type(screen.getByLabelText('Phòng'), 'A101{Enter}')
    expect(await screen.findByRole('checkbox', { name: 'Thi Giải tích' })).toBeTruthy()

    // Dòng không có nút xóa riêng, bấm vào dòng rồi xóa trong hộp thoại.
    await userEvent.click(button(/^Gần nhất · Lịch thi/))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }))
    expect(screen.queryByRole('checkbox', { name: 'Thi thử' })).toBeNull()

    await userEvent.click(button('Ngày'))
    expect(button('Mở môn Giải tích, 09:30 đến 11:00')).toBeTruthy()
    expect(checkbox('Thi Giải tích').closest('li')?.textContent).toContain('Phòng A101')

    // Form thêm việc chung không hỏi môn, sửa việc đã gắn môn thì vẫn đổi được.
    expect(screen.queryByRole('button', { name: /^Môn học:/ })).toBeNull()
    await userEvent.click(button('Sửa: Thi Giải tích'))
    expect(button('Môn học: Giải tích')).toBeTruthy()
  })

  it('mất mạng lúc ghi ý tưởng thì chữ đã gõ vẫn còn', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    vi.stubGlobal('fetch', async () => Response.error())
    await openIdeaCapture()
    await userEvent.type(screen.getByLabelText('Ý tưởng'), 'Bán ebook{Enter}')
    expect((await screen.findByRole('alert')).textContent).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Ý tưởng').value).toBe('Bán ebook')
  })

  it('báo trước giờ của việc một lần, đổi được số phút báo trước', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 13, 49, 30) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    const tasks = [
      createTask({ title: 'Họp nhóm', time: '14:00' }),
      createTask({ title: 'Nộp bài', time: '14:15' }),
    ]
    vi.stubGlobal('fetch', createFakeApi({ tasks }))
    renderApp()
    await advance(100)
    fireEvent.click(button('Cài đặt'))
    fireEvent.click(button('Nhắc việc'))
    await advance(45_000)
    expect(screen.getByRole('alert').textContent).toContain('Họp nhóm')
    fireEvent.click(button('Đóng nhắc việc'))

    fireEvent.click(button('Báo khi việc sắp đến giờ: Trước 10 phút'))
    fireEvent.click(button('Không báo'))
    await advance(30 * 60_000)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(button('Báo khi việc sắp đến giờ: Không báo')).toBeTruthy()
  })

  it('hoãn lời nhắc: chọn mức có sẵn hoặc tự đặt giờ, hoàn tác được, để mai thì đổi ngày', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 13, 49, 50) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    vi.stubGlobal('fetch', createFakeApi({ tasks: [createTask({ title: 'Họp nhóm', time: '14:00' })] }))
    renderApp()
    await advance(100)
    await advance(30_000)
    expect(screen.getByRole('alert').textContent).toContain('Họp nhóm')

    fireEvent.click(button('Hoãn'))
    fireEvent.click(button('10 phút lúc 14:00'))
    await advance(100)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Nhắc lại lúc 14:00')).toBeTruthy()
    fireEvent.click(button('Hoàn tác'))
    await advance(100)
    expect(screen.queryByText('Nhắc lại lúc 14:00')).toBeNull()

    // Bấm vào thông báo khi app đã tắt.
    cleanup()
    window.history.replaceState(null, '', '/?task=H%E1%BB%8Dp%20nh%C3%B3m')
    renderApp()
    await advance(100)
    expect(window.location.search).toBe('')
    fireEvent.click(button('Chọn giờ tự đặt giờ nhắc'))
    fireEvent.change(screen.getByLabelText('Giờ nhắc lại'), { target: { value: '1630' } })
    fireEvent.click(button('Nhắc lại lúc 16:30'))
    await advance(100)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Nhắc lại lúc 16:30')).toBeTruthy()

    await advance(2 * 60 * 60_000 + 40 * 60_000)
    expect(screen.getByRole('alert').textContent).toContain('Họp nhóm')
    fireEvent.click(button('Hoãn'))
    fireEvent.click(button('Ngày mai xử lý, 14:00'))
    await advance(100)
    expect(screen.queryByRole('checkbox', { name: 'Họp nhóm' })).toBeNull()
    expect(screen.getByText('Đã chuyển “Họp nhóm” sang ngày mai, 14:00')).toBeTruthy()
  })

  it('bảng chọn: việc hằng ngày thì bỏ qua lần này, việc nhóm thì không đổi ngày', async () => {
    vi.stubGlobal(
      'fetch',
      createFakeApi({
        organizations: [organization],
        tasks: [
          createTask({ title: 'Uống thuốc', time: '08:00', repeat: 'daily' }),
          createTask({ title: 'Gửi bài', time: '09:00', organizationId: 'org', assigneeId: 'm-an' }),
        ],
      }),
    )
    window.history.replaceState(null, '', `/?task=${encodeURIComponent('Gửi bài')}`)
    renderApp()
    const dialog = await screen.findByRole('dialog', { name: 'Gửi bài' })
    expect(within(dialog).queryByRole('button', { name: /^Ngày mai xử lý|^Bỏ qua/ })).toBeNull()
    cleanup()

    const id = `Uống thuốc@${toKey(new Date())}`
    window.history.replaceState(null, '', `/?task=${encodeURIComponent(id)}`)
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Bỏ qua hôm nay' }))
    expect(screen.queryByRole('checkbox', { name: 'Uống thuốc' })).toBeNull()
  })

  it('đến khung giờ đã cài thì nhắc việc chưa xong đúng một lần', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 19, 59, 30) })
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    renderApp()
    await advance(100)
    fireEvent.change(screen.getByLabelText('Tên việc'), { target: { value: 'Nộp bài' } })
    fireEvent.click(button('Thêm việc'))
    fireEvent.click(button('Cài đặt'))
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

    await userEvent.click(screen.getByLabelText('Tên việc'))
    await userEvent.click(button('Giao cho: Chưa giao'))
    await userEvent.click(button('Bình'))
    await userEvent.type(screen.getByLabelText('Tên việc'), 'Đặt phòng{Enter}')
    const item = (await screen.findByRole('checkbox', { name: 'Đặt phòng' })).closest('li')!
    expect(within(item).getByText('Bình')).toBeTruthy()
  })

  it('gửi lời mời đang chờ bằng mã QR, bảng chia sẻ của điện thoại hoặc sao chép link', async () => {
    const pending = { id: 'loi-moi', email: 'chi@example.com', role: 'member' as const }
    vi.stubGlobal(
      'fetch',
      createFakeApi({ organizations: [{ ...organization, invitations: [pending] }] }),
    )
    const user = userEvent.setup()
    const share = vi.fn(async () => {})
    Object.assign(navigator, { share })
    renderApp()
    await screen.findByLabelText('Tên việc')
    await openOrganization()
    await user.click(button('Thành viên'))
    await user.click(button('Gửi link mời: chi@example.com'))

    const link = `${window.location.origin}/?invite=loi-moi`
    expect(screen.getByRole('img', { name: 'Mã QR của link mời' })).toBeTruthy()
    await user.click(button('Gửi qua Zalo, Messenger'))
    expect(share).toHaveBeenCalledWith({
      text: expect.stringContaining('chi@example.com'),
      url: link,
    })
    await user.click(button('Sao chép link'))
    expect(await navigator.clipboard.readText()).toBe(link)
    Reflect.deleteProperty(navigator, 'share')
  })

  it('tạo link mời cả nhóm thì mở hộp gửi ngay, tắt link thì tạo lại được', async () => {
    vi.stubGlobal('fetch', createFakeApi({ organizations: [organization] }))
    const user = userEvent.setup()
    renderApp()
    await screen.findByLabelText('Tên việc')
    await openOrganization()
    await user.click(button('Thành viên'))
    await user.click(button('Tạo link nhóm'))

    await user.click(await screen.findByRole('button', { name: 'Sao chép link' }))
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/?join=link-chung`)
    await user.click(button('Đóng'))
    await user.click(button('Tắt link'))
    expect(await screen.findByRole('button', { name: 'Tạo link nhóm' })).toBeTruthy()
  })

  it('chuyển việc lưu trong trình duyệt vào tài khoản', async () => {
    const { id, title, date, time, done } = createTask({ title: 'Việc cũ' })
    const legacy = { id, title, date, time, done }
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

describe('mời bật thông báo', () => {
  const stubPush = (answer: NotificationPermission) => {
    const Notification = {
      permission: 'default' as NotificationPermission,
      requestPermission: vi.fn(async () => (Notification.permission = answer)),
    }
    const pushManager = {
      getSubscription: async () => null,
      subscribe: async () => ({ toJSON: () => ({ endpoint: 'https://push.example', keys: {} }) }),
    }
    const registration = { pushManager }
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('PushManager', class {})
    vi.stubGlobal('Notification', Notification)
    vi.stubGlobal('fetch', withPushApi(createFakeApi()))
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        ready: Promise.resolve(registration),
        getRegistration: async () => registration,
      }),
    })
    return Notification
  }
  const withPushApi =
    (fakeApi: ReturnType<typeof createFakeApi>) => async (input: string, init?: RequestInit) =>
      input.includes('/push/') ? Response.json({ publicKey: 'key' }) : fakeApi(input, init)
  const reopen = async () => {
    cleanup()
    renderApp()
    await screen.findByRole('checkbox', { name: 'Nộp bài' })
    await act(async () => {})
  }
  const invite = () => screen.queryByRole('dialog')

  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 25, 9), toFake: ['Date'] }))
  afterEach(() => Reflect.deleteProperty(navigator, 'serviceWorker'))

  it('chỉ mời khi có việc đặt giờ, chỉ xin quyền khi bấm nút, bật xong thì thôi', async () => {
    const { requestPermission } = stubPush('granted')
    renderApp()
    await addTask('Mua sữa')
    expect(invite()).toBeNull()

    await userEvent.type(screen.getByLabelText('Tên việc'), '15h nộp bài{Enter}')
    expect((await screen.findByRole('dialog')).textContent).toContain('“Nộp bài” lúc 15:00 hôm nay')
    expect(requestPermission).not.toHaveBeenCalled()

    await userEvent.click(button('Bật thông báo'))
    expect(await screen.findByText(/^Đã bật thông báo/)).toBeTruthy()
    expect(invite()).toBeNull()
  })

  it('bấm để sau thì một tuần sau mới mời thêm một lần cuối', async () => {
    stubPush('granted')
    renderApp()
    await userEvent.type(await screen.findByLabelText('Tên việc'), '15h mai nộp bài{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Để sau' }))
    expect(invite()).toBeNull()

    vi.setSystemTime(new Date(2026, 11, 26, 9))
    await reopen()
    expect(invite()).toBeNull()

    localStorage.setItem(
      'note.pushInvite',
      JSON.stringify({ count: 1, at: new Date(2026, 11, 18).getTime(), blocked: false }),
    )
    await reopen()
    await userEvent.click(button('Để sau'))
    vi.setSystemTime(new Date(2026, 11, 26, 10))
    await reopen()
    expect(invite()).toBeNull()
    expect(JSON.parse(localStorage.getItem('note.pushInvite')!).count).toBe(2)
  })

  it('không cho phép thì chỉ cách mở lại và thôi mời, bỏ chặn rồi thì mời bật cho xong', async () => {
    const notification = stubPush('denied')
    renderApp()
    await userEvent.type(await screen.findByLabelText('Tên việc'), '15h nộp bài{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Bật thông báo' }))
    expect(await screen.findByText('Thông báo đang bị chặn')).toBeTruthy()
    await userEvent.click(button('Đã hiểu'))
    await reopen()
    expect(invite()).toBeNull()

    notification.permission = 'granted'
    await reopen()
    expect(button('Bật thông báo')).toBeTruthy()
  })

  it('iPhone chưa thêm app vào màn hình chính thì chỉ cách thêm', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: !query.includes('standalone'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone Safari/604.1')
    renderApp()
    await userEvent.type(await screen.findByLabelText('Tên việc'), '15h nộp bài{Enter}')
    expect((await screen.findByRole('dialog')).textContent).toContain('Thêm vào Màn hình chính')
    expect(screen.queryByRole('button', { name: 'Bật thông báo' })).toBeNull()
    userAgent.mockRestore()
  })
})

describe('thêm app vào màn hình chính', () => {
  const SAFARI =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
  const ZALO =
    'Mozilla/5.0 (Linux; Android 16; SM-S731B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/153.0.8010.36 Mobile Safari/537.36 Zalo android/260901903 ZaloTheme/light ZaloLanguage/vi'
  const CHROME =
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Mobile Safari/537.36'
  const openOnPhone = (userAgent: string) => {
    stubMatchMedia(false)
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
    renderApp()
  }
  const card = () => screen.queryByRole('region', { name: 'Thêm app vào màn hình chính' })

  afterEach(() => vi.restoreAllMocks())
  const invite = () => screen.queryByRole('dialog', { name: 'Thêm BusyBamboo vào màn hình chính' })
  const skipInvite = () => localStorage.setItem('note.installInvited', '1')

  it('lần đầu mở app trên điện thoại thì mời, các lần sau thì thôi', async () => {
    openOnPhone(SAFARI)
    await userEvent.click(await screen.findByRole('button', { name: 'Để sau' }))
    expect(invite()).toBeNull()

    cleanup()
    renderApp()
    await screen.findByRole('button', { name: 'Thêm việc' })
    expect(invite()).toBeNull()
  })

  it('mở app ở trang khác thì chờ về trang Ngày mới mời, để sau thì vẫn ở trang Ngày', async () => {
    window.history.replaceState(null, '', '/?view=google')
    openOnPhone(SAFARI)
    await screen.findByRole('heading', { name: 'Google Calendar' })
    await userEvent.click(button('Ngày'))
    await userEvent.click(await screen.findByRole('button', { name: 'Để sau' }))
    expect(button('Thêm việc')).toBeTruthy()
    expect(window.location.search).toBe('')
  })

  it('từ bảng mời mở được hướng dẫn, iPhone không bị mời bật thông báo ngay sau đó', async () => {
    vi.stubGlobal('isSecureContext', true)
    const task = createTask({ title: 'Nộp bài', date: shiftDays(toKey(new Date()), 1), time: '15:00' })
    vi.stubGlobal('fetch', createFakeApi({ tasks: [task] }))
    openOnPhone(SAFARI)
    await screen.findByRole('button', { name: 'Để sau' })
    await userEvent.click(within(invite()!).getByRole('button', { name: 'Xem cách thêm' }))
    expect(screen.getByRole('dialog').textContent).toContain('Mở BusyBamboo từ màn hình chính')
    await userEvent.click(button('Đã hiểu'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('iPhone thì mở hướng dẫn, đóng thẻ rồi vẫn mở lại được từ Menu', async () => {
    skipInvite()
    openOnPhone(SAFARI)
    await userEvent.click(await screen.findByRole('button', { name: 'Xem cách thêm' }))
    expect(screen.getByRole('dialog').textContent).toContain('Thêm vào Màn hình chính')

    await userEvent.click(button('Đã hiểu'))
    await userEvent.click(button('Ẩn lời mời thêm app'))
    expect(card()).toBeNull()
    await userEvent.click(button('Menu'))
    await userEvent.click(button('Thêm app vào màn hình chính'))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('mở trong Zalo thì chỉ cách chuyển sang trình duyệt thật', async () => {
    skipInvite()
    openOnPhone(ZALO)
    await userEvent.click(await screen.findByRole('button', { name: 'Xem cách thêm' }))
    expect(screen.getByRole('dialog').textContent).toContain('Bạn đang mở trong Zalo')
    expect(button('Sao chép link')).toBeTruthy()
  })

  it('Android cho cài thì bấm một lần là cài, cài xong thì ẩn thẻ', async () => {
    skipInvite()
    watchInstall()
    openOnPhone(CHROME)
    await screen.findByRole('button', { name: 'Xem cách thêm' })
    const prompt = vi.fn(async () => {})
    act(() => void window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })))
    await userEvent.click(button('Cài app'))
    expect(prompt).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()

    act(() => void window.dispatchEvent(new Event('appinstalled')))
    expect(card()).toBeNull()
  })
})

describe('Google Calendar', () => {
  const openPage = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Cài đặt' }))
    await userEvent.click(button('Google Calendar'))
  }

  it('ngắt kết nối phải xác nhận trước', async () => {
    const google = { connected: true, email: 'an@gmail.com', syncedAt: '2026-12-25T09:00:00Z' }
    vi.stubGlobal('fetch', createFakeApi({ google }))
    renderApp()
    await openPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Ngắt kết nối' }))
    const dialog = within(screen.getByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Ngắt kết nối' }))
    expect(await screen.findByRole('button', { name: 'Kết nối lại' })).toBeTruthy()
  })

  it('kết nối hết hạn thì báo ở mọi trang', async () => {
    vi.stubGlobal('fetch', createFakeApi({ google: { email: 'an@gmail.com', error: 'expired' } }))
    renderApp()
    expect(await screen.findByText('Google Calendar đã dừng đồng bộ')).toBeTruthy()
    await userEvent.click(button('Xem'))
    expect(await screen.findByRole('button', { name: 'Kết nối lại' })).toBeTruthy()
    expect(screen.queryByText('Google Calendar đã dừng đồng bộ')).toBeNull()
  })

  it('quay về từ Google mà chưa cho quyền thì mở đúng trang và nói lý do', async () => {
    window.history.replaceState(null, '', '/?google=denied')
    renderApp()
    expect(await screen.findByText(/chưa có quyền dùng lịch/)).toBeTruthy()
    await waitFor(() => expect(window.location.search).toBe('?view=google'))
  })
})

describe('xóa tài khoản', () => {
  it('nói rõ nhóm nào về tay ai, sai mật khẩu thì báo lỗi và ở nguyên', async () => {
    const alone = { ...organization, id: 'alone', name: 'Nhóm B', members: [organization.members[0]] }
    const fakeApi = createFakeApi({ organizations: [organization, alone] })
    const bodies: unknown[] = []
    vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
      if (input !== '/api/account/delete') return fakeApi(input, init)
      bodies.push(JSON.parse(String(init.body)))
      return Response.json({ message: 'Mật khẩu chưa đúng.' }, { status: 400 })
    })
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Cài đặt'))
    await userEvent.click(button('Tài khoản'))
    await userEvent.click(button('Xóa tài khoản'))

    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Nhóm A: Bình (binh@example.com) thành chủ sở hữu',
      'Nhóm B: bị xóa cùng việc và tài liệu, vì chỉ có mình bạn',
    ])
    await userEvent.type(dialog.getByLabelText('Mật khẩu đăng nhập'), 'sai-mat-khau{Enter}')
    expect((await dialog.findByRole('alert')).textContent).toBe('Mật khẩu chưa đúng.')
    expect(bodies).toEqual([{ password: 'sai-mat-khau' }])
  })
})

describe('góp ý', () => {
  it('gửi lỗi thì giữ chữ đã gõ, gửi lại được thì đóng và cảm ơn', async () => {
    const fakeApi = createFakeApi()
    const bodies: unknown[] = []
    vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
      if (input !== '/api/feedback') return fakeApi(input, init)
      bodies.push(JSON.parse(String(init.body)))
      return bodies.length === 1
        ? Response.json({ message: 'Chưa gửi được góp ý.' }, { status: 500 })
        : new Response(null, { status: 204 })
    })
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Thống kê'))
    await userEvent.click(button('Góp ý'))
    await userEvent.click(button('Đề xuất'))
    await userEvent.type(screen.getByLabelText('Nội dung'), 'Thêm widget')
    await userEvent.click(button('Gửi góp ý'))
    expect((await screen.findByRole('alert')).textContent).toBe('Chưa gửi được góp ý.')

    await userEvent.click(button('Gửi góp ý'))
    expect(await screen.findByText('Đã gửi góp ý. Cảm ơn bạn!')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(bodies[1]).toEqual({ kind: 'idea', message: 'Thêm widget', view: 'stats' })
  })
})

describe('ủng hộ tác giả', () => {
  it('mở từ chân sidebar, có ảnh QR và số tài khoản, đóng được', async () => {
    renderApp()
    await screen.findByLabelText('Tên việc')
    await userEvent.click(button('Ủng hộ tác giả'))

    const dialog = within(screen.getByRole('dialog', { name: 'Ủng hộ tác giả' }))
    expect(dialog.getByRole('img', { name: 'Mã QR chuyển khoản cho tác giả' })).toBeTruthy()
    expect(dialog.getByRole('button', { name: 'Sao chép số tài khoản' })).toBeTruthy()

    await userEvent.click(dialog.getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('trang thống kê của admin', () => {
  const adminStats: AdminStats = {
    accounts: 5,
    registeredThisWeek: 2,
    openedToday: 2,
    openedThisWeek: 4,
    opened: 4,
    installed: 1,
    notified: 3,
    retention: [
      { after: 3, total: 4, returned: 2 },
      { after: 7, total: 0, returned: 0 },
    ],
    days: [{ date: '2026-12-28', opened: 2, registered: 1 }],
    since: '2026-12-28',
  }
  const openPage = () => window.history.replaceState(null, '', '/?view=admin')

  it('admin mở thẳng địa chỉ vẫn vào đúng trang', async () => {
    vi.stubGlobal('fetch', createFakeApi({ adminStats }))
    openPage()
    renderApp()
    expect(await screen.findByText('2/4 người')).toBeTruthy()
    expect(screen.getByText('Chưa ai đăng ký đủ 7 ngày')).toBeTruthy()
    expect(button('Thống kê người dùng')).toBeTruthy()
    expect(window.location.search).toBe('?view=admin')
  })

  it('danh sách người dùng có tên, email, ngày mở app gần nhất và tìm được', async () => {
    const createUser = (id: string, lastOpenedOn: string | null): AdminUser => ({
      id,
      name: `Tên ${id}`,
      email: `${id}@example.com`,
      registeredOn: '2026-12-20',
      lastOpenedOn,
    })
    const adminUsers = [createUser('binh', toKey(new Date())), createUser('chi', null)]
    vi.stubGlobal('fetch', createFakeApi({ adminStats, adminUsers }))
    openPage()
    renderApp()
    const row = async (name: RegExp) => (await screen.findByRole('row', { name })).textContent
    expect(await row(/Tên binh/)).toBe('Tên binhbinh@example.com20/12/2026Hôm nay')
    expect(await row(/Tên chi/)).toContain('Chưa ghi nhận')

    await userEvent.type(screen.getByLabelText('Tìm người dùng'), 'chi')
    await waitFor(() => expect(screen.queryByText('Tên binh')).toBeNull())
    expect(screen.getByText('1–1 trong 1 người')).toBeTruthy()
  })

  it('người khác không thấy trong menu, mở thẳng địa chỉ thì về trang Ngày', async () => {
    openPage()
    renderApp()
    expect(await screen.findByLabelText('Tên việc')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Thống kê người dùng' })).toBeNull()
  })
})
