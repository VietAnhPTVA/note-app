import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

beforeEach(() => {
  localStorage.clear()
  // Báo cho các store đọc lại dữ liệu, giống như khi tab khác xóa localStorage.
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
})

afterEach(cleanup)
