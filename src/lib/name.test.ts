import { expect, it } from 'vitest'
import { getCallName } from './name'

it.each([
  ['Phạm Trần Việt Anh', 'Việt Anh'],
  ['Pham Tran Viet Anh', 'Viet Anh'],
  ['Nguyễn Văn An', 'An'],
  ['Trần Thị Thanh Mai', 'Thanh Mai'],
  ['Lê An', 'An'],
  ['Việt Anh', 'Việt Anh'],
  ['Mai Anh', 'Mai Anh'],
  [' Vanh ', 'Vanh'],
])('gọi "%s" là "%s"', (fullName, expected) => {
  expect(getCallName(fullName)).toBe(expected)
})
