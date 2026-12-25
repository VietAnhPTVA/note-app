import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { createFakeApi } from './test-api'

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', createFakeApi())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
