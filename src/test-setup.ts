import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { createFakeApi } from './test-api'

// jsdom chưa hỗ trợ showModal.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

// jsdom chưa có matchMedia. Mặc định là màn rộng, test nào cần điện thoại thì tự đổi.
export const stubMatchMedia = (matches: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  stubMatchMedia(true)
  vi.stubGlobal('fetch', createFakeApi())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
