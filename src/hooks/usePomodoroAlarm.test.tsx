import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pomodoro } from '../lib/pomodoro'
import { usePomodoroAlarm } from './usePomodoroAlarm'

const MINUTE = 60_000
const show = vi.fn()
let sent: { phase: string; remaining: number | null }[]
let pushed: () => void

vi.mock('../lib/notify', () => ({
  showSystemNotification: () => show(),
  onNotificationOpen: () => () => {},
  onNoticePushed: (_tag: string, listener: () => void) => {
    pushed = listener
    return () => {}
  },
}))

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 9, 0) })
  show.mockClear()
  sent = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    return new Response(null, { status: 204 })
  })
  pomodoro.reset()
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const run = async (action: () => void) => {
  act(action)
  await advance(0)
}
function render(initialProps = { pushEnabled: true, offline: false }) {
  const onFinish = vi.fn()
  const hook = renderHook((props) => usePomodoroAlarm({ ...props, onOpen: () => {}, onFinish }), {
    initialProps,
  })
  return { ...hook, onFinish }
}

it('hẹn máy chủ khi chạy, hủy khi tạm dừng, bỏ qua hoặc app đã tự báo', async () => {
  const { onFinish } = render()
  await advance(0)
  await run(pomodoro.start)
  await advance(MINUTE)
  await run(pomodoro.pause)
  await run(pomodoro.start)
  await run(pomodoro.skip)
  await run(pomodoro.start)
  await advance(5 * MINUTE + 100)
  expect(sent.map(({ remaining }) => remaining && remaining / MINUTE)).toEqual([
    null, 25, null, 24, null, 5, null,
  ])
  expect(onFinish).toHaveBeenCalledOnce()
  expect(show).toHaveBeenCalledOnce()
})

it('bấm nhanh hơn mạng thì trạng thái gửi sau cùng vẫn đúng', async () => {
  render()
  act(pomodoro.start)
  act(pomodoro.pause)
  act(pomodoro.start)
  act(pomodoro.pause)
  await advance(0)
  expect(sent.at(-1)?.remaining).toBeNull()
})

it('chưa bật thông báo thì không gửi gì, có mạng lại thì hẹn lại với thời gian còn lại', async () => {
  const { rerender } = render({ pushEnabled: false, offline: false })
  await run(pomodoro.start)
  rerender({ pushEnabled: true, offline: true })
  await advance(MINUTE)
  expect(sent).toEqual([])
  rerender({ pushEnabled: true, offline: false })
  await advance(0)
  expect(sent).toEqual([{ phase: 'focus', remaining: 24 * MINUTE }])
})

it('máy chủ đã báo thì app sang chặng mới mà không báo thêm', async () => {
  const { onFinish } = render()
  await run(pomodoro.start)
  // Máy ngủ: giờ đã trôi nhưng hẹn giờ của trang chưa chạy.
  vi.setSystemTime(Date.now() + 25 * MINUTE + 3_000)
  act(pushed)
  act(pushed)
  expect(onFinish).toHaveBeenCalledOnce()
  expect(show).not.toHaveBeenCalled()
})

it('mở lại app sau khi hết giờ thì chỉ hiện trên màn hình', async () => {
  act(pomodoro.start)
  vi.setSystemTime(Date.now() + 30 * MINUTE)
  const { onFinish } = render()
  await advance(100)
  expect(onFinish).toHaveBeenCalledOnce()
  expect(show).not.toHaveBeenCalled()
})
