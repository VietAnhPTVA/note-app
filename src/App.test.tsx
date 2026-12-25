import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const addTask = async (title: string) => {
  await userEvent.type(screen.getByLabelText('Tên việc'), `${title}{Enter}`)
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const checkbox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name })

afterEach(() => vi.useRealTimers())

describe('App', () => {
  it('tick thì khóa việc, bỏ tick thì mở lại', async () => {
    render(<App />)
    await addTask('Ôn thi')

    await userEvent.click(checkbox('Ôn thi'))
    expect(checkbox('Ôn thi').checked).toBe(true)
    expect(checkbox('Ôn thi').closest('li')?.dataset.done).toBe('true')
    expect(button('Sửa: Ôn thi').disabled).toBe(true)

    await userEvent.click(checkbox('Ôn thi'))
    expect(checkbox('Ôn thi').checked).toBe(false)
    expect(button('Sửa: Ôn thi').disabled).toBe(false)
  })

  it('việc thêm cho ngày mai chỉ hiện ở ngày mai và còn nguyên khi mở lại app', async () => {
    const { unmount } = render(<App />)
    await userEvent.click(button('Ngày mai'))
    await addTask('Họp nhóm')
    unmount()

    render(<App />)
    expect(screen.queryByText('Họp nhóm')).toBeNull()
    await userEvent.click(button('Ngày mai'))
    expect(screen.getByText('Họp nhóm')).toBeTruthy()
  })

  it('xóa nhầm thì hoàn tác được', async () => {
    render(<App />)
    await addTask('Mua vé')
    await userEvent.click(button('Xóa: Mua vé'))
    expect(screen.queryByRole('checkbox')).toBeNull()
    await userEvent.click(button('Hoàn tác'))
    expect(checkbox('Mua vé')).toBeTruthy()
  })

  it('đến khung giờ đã cài thì nhắc việc chưa xong đúng một lần', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 25, 19, 59, 30) })
    render(<App />)
    fireEvent.change(screen.getByLabelText('Tên việc'), { target: { value: 'Nộp bài' } })
    fireEvent.click(button('Thêm việc'))
    fireEvent.click(button('Nhắc việc'))
    fireEvent.click(button('Thêm khung giờ')) // mặc định 20:00, mỗi ngày
    expect(screen.queryByRole('alert')).toBeNull()

    act(() => vi.advanceTimersByTime(45_000))
    expect(screen.getByRole('alert').textContent).toContain('Chưa xong 1 việc hôm nay')

    fireEvent.click(button('Đóng nhắc việc'))
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
