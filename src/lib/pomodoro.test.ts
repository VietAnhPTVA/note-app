import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api, ApiError } from './api'
import { getPending, hidePendingTitles, sendPending, subscribePending } from './focus-outbox'
import { formatLeft, getMinutes, getPomodoro, nextPhase, pomodoro, subscribe } from './pomodoro'

vi.mock('./api', async (load) => ({ ...(await load<object>()), api: vi.fn() }))

const MINUTE = 60_000
const pass = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE)
const pending = () => getPending().map(({ minutes, completed, date }) => [minutes, completed, date])

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 9, 0) })
  pomodoro.close()
  localStorage.clear()
  // Đăng ký rồi bỏ ngay để hàng chờ đọc lại từ đầu.
  subscribePending(() => {})()
  vi.mocked(api).mockReset().mockResolvedValue(undefined)
})
afterEach(() => vi.useRealTimers())

it('phiên thứ tư được nghỉ dài, bỏ qua thì không tính phiên, sang ngày mới đếm lại', () => {
  const state = { ...getPomodoro(), date: '2026-12-25', sessions: 3 }
  expect(nextPhase(state, true, '2026-12-25')).toMatchObject({ phase: 'long', sessions: 4 })
  expect(nextPhase(state, false, '2026-12-25')).toMatchObject({ phase: 'short', sessions: 3 })
  expect(nextPhase(state, true, '2026-12-26')).toMatchObject({ phase: 'short', sessions: 1 })
  expect(nextPhase({ ...state, phase: 'long' }, true, '2026-12-25').phase).toBe('focus')
})

it('hiện giờ còn lại, làm tròn lên để không hiện 00:00 khi chưa hết', () => {
  expect([formatLeft(25 * 60_000), formatLeft(61_000), formatLeft(1)]).toEqual([
    '25:00',
    '01:01',
    '00:01',
  ])
})

it('chạy hết giờ thì lưu một phiên vào ngày kết thúc, dù mở lại app hôm sau và gọi nhiều lần', () => {
  pomodoro.setTask({ id: 'bao-cao', title: 'Báo cáo' })
  pomodoro.start()
  const { runId, endsAt } = getPomodoro()
  pass(24 * 60)
  expect(pomodoro.finish(Date.now())).toBe('focus')
  expect(pomodoro.finish(Date.now())).toBeNull()
  expect(getPending()).toMatchObject([
    { id: runId, taskId: 'bao-cao', title: 'Báo cáo', minutes: 25, completed: true },
  ])
  expect(getPending()[0]).toMatchObject({
    date: '2026-12-25',
    endedAt: new Date(endsAt ?? 0).toISOString(),
  })
  expect(getPomodoro().planted?.id).toBe(runId)
})

it('bỏ dở thì cộng số phút đã chạy, không tính lúc tạm dừng, chưa đủ một phút thì thôi', () => {
  pomodoro.start()
  pass(10)
  pomodoro.pause()
  pass(24 * 60)
  expect(pomodoro.reset()).toBe(10)
  expect(pomodoro.reset()).toBe(0)
  pomodoro.start()
  pass(0.5)
  expect(pomodoro.skip()).toBe(0)
  // Đang là giờ nghỉ.
  pomodoro.start()
  pass(3)
  expect(pomodoro.skip()).toBe(0)
  expect(pending()).toEqual([[10, false, '2026-12-25']])
  expect(getPomodoro().planted).toBeNull()
})

it('tự chọn số phút: giờ nghỉ đổi theo gợi ý, chỉnh riêng được, đang chạy thì không đổi', () => {
  const get = () => {
    const { focusMinutes, breakMinutes, remaining } = getPomodoro()
    return [focusMinutes, breakMinutes, remaining / MINUTE]
  }
  pomodoro.setFocusMinutes(2)
  expect(get()).toEqual([2, 1, 2])
  pomodoro.setFocusMinutes(50)
  expect(get()).toEqual([50, 10, 50])
  pomodoro.setBreakMinutes(7)
  expect(get()).toEqual([50, 7, 50])
  expect(getMinutes(getPomodoro(), 'long')).toBe(20)

  pomodoro.setFocusMinutes(3)
  pomodoro.start()
  pomodoro.setFocusMinutes(10)
  pass(3)
  pomodoro.finish(Date.now())
  expect(pending()).toEqual([[3, true, '2026-12-25']])
  expect(get()).toEqual([3, 1, 1])
  pomodoro.skip()
  expect(get()).toEqual([3, 1, 3])
})

it('đồng hồ 50/10 đang chạy ở bản app cũ thì vẫn chạy tiếp', () => {
  const { focusMinutes: _focus, breakMinutes: _break, ...rest } = getPomodoro()
  const old = { ...rest, preset: 'deep', remaining: 50 * MINUTE, endsAt: Date.now() + 20 * MINUTE }
  localStorage.setItem('note.pomodoro', JSON.stringify(old))
  subscribe(() => {})
  window.dispatchEvent(new Event('storage'))
  expect(getPomodoro()).toMatchObject({ focusMinutes: 50, breakMinutes: 10, endsAt: old.endsAt })
  pass(20)
  pomodoro.finish(Date.now())
  expect(pending()).toEqual([[50, true, '2026-12-25']])
})

it('nghỉ dài tính cả phiên làm ở máy khác', () => {
  pomodoro.start()
  pass(25)
  pomodoro.finish(Date.now(), () => 3)
  expect(getPomodoro().phase).toBe('long')
})

it('lỗi mạng thì giữ lại để gửi sau, máy chủ từ chối dữ liệu thì bỏ', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const run = () => {
    pomodoro.start()
    pass(5)
    pomodoro.reset()
  }
  const onSent = vi.fn()
  run()
  vi.mocked(api).mockRejectedValueOnce(new ApiError(0, 'Mất mạng'))
  await expect(sendPending('an', onSent)).rejects.toThrow()
  expect(pending()).toHaveLength(1)
  await sendPending('an', onSent)
  expect(onSent).toHaveBeenCalledOnce()
  expect(pending()).toEqual([])

  run()
  vi.mocked(api).mockRejectedValueOnce(new ApiError(400, 'Sai'))
  await sendPending('an', onSent)
  expect(onSent).toHaveBeenCalledOnce()
  expect(pending()).toEqual([])
})

it('máy dùng chung: người sau không gửi và không đọc được phiên của người trước', async () => {
  pomodoro.claim('an')
  pomodoro.setTask({ id: 'a', title: 'Việc riêng' })
  pomodoro.start()
  pass(5)
  expect(pomodoro.close()).toBe('an')
  hidePendingTitles()
  expect(JSON.stringify(localStorage)).not.toContain('Việc riêng')

  pomodoro.claim('binh')
  await sendPending('binh', () => {})
  expect(api).not.toHaveBeenCalled()
  await sendPending('an', () => {})
  expect(api).toHaveBeenCalledOnce()
})
