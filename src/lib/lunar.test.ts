import { describe, expect, it } from 'vitest'
import { formatLunar, formatLunarShort, toLunar } from './lunar'

describe('toLunar', () => {
  // 1985, 2007, 2030 là các năm Tết Việt Nam khác Tết Trung Quốc.
  it.each([
    '1968-01-29',
    '1985-01-21',
    '2000-02-05',
    '2007-02-17',
    '2023-01-22',
    '2024-02-10',
    '2025-01-29',
    '2026-02-17',
    '2027-02-06',
    '2030-02-02',
  ])('%s là mùng 1 Tết', (key) => {
    expect(toLunar(key)).toEqual({ day: 1, month: 1, leap: false })
  })

  it('có tháng nhuận', () => {
    expect(toLunar('2025-07-24')).toEqual({ day: 30, month: 6, leap: false })
    expect(toLunar('2025-07-25')).toEqual({ day: 1, month: 6, leap: true })
    expect(toLunar('2025-08-23')).toEqual({ day: 1, month: 7, leap: false })
  })
})

it('ghi ngày âm như cách nói quen thuộc', () => {
  expect(formatLunar({ day: 1, month: 6, leap: true })).toBe('mùng 1 tháng 6 nhuận')
  expect(formatLunar({ day: 15, month: 7, leap: false })).toBe('rằm tháng 7')
  expect(formatLunar({ day: 23, month: 12, leap: false })).toBe('23 tháng 12')
  expect(formatLunarShort({ day: 1, month: 12, leap: false })).toBe('1/12')
  expect(formatLunarShort({ day: 15, month: 7, leap: false })).toBe('15')
})
