import { expect, it } from 'vitest'
import { formatLeft, getPomodoro, nextPhase } from './pomodoro'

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
