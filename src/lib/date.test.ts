import { describe, expect, it } from 'vitest'
import { monthGrid, parseTime, toKey } from './date'

describe('parseTime', () => {
  it.each([
    ['8', '08:00'],
    ['20', '20:00'],
    ['830', '08:30'],
    ['0830', '08:30'],
    ['8:30', '08:30'],
    ['8h30', '08:30'],
  ])('hiểu %s là %s', (text, expected) => {
    expect(parseTime(text)).toBe(expected)
  })

  it.each(['', '24', '8:75', 'abc', '8:3'])('từ chối "%s"', (text) => {
    expect(parseTime(text)).toBeNull()
  })
})

it('lưới tháng bắt đầu từ Thứ hai và luôn có 6 tuần', () => {
  const grid = monthGrid(new Date(2027, 1, 1))
  expect(grid).toHaveLength(42)
  expect(toKey(grid[0])).toBe('2027-02-01')
})
