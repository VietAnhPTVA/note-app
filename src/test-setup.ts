import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { setOffline } from './lib/connection'
import { createFakeApi } from './test-api'

// jsdom chưa hỗ trợ showModal.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

// jsdom chưa cuộn được.
window.scrollTo = () => {}

// jsdom chưa có IntersectionObserver. Coi như mọi phần tử đều đang ở trong màn hình.
window.IntersectionObserver = class {
  #onChange: IntersectionObserverCallback
  constructor(onChange: IntersectionObserverCallback) {
    this.#onChange = onChange
  }
  observe() {
    this.#onChange([{ isIntersecting: true } as IntersectionObserverEntry], this as never)
  }
  disconnect() {}
} as unknown as typeof IntersectionObserver

// jsdom chưa có matchMedia. Mặc định là màn rộng, test nào cần điện thoại thì tự đổi.
export const stubMatchMedia = (matches: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))

beforeEach(() => {
  localStorage.clear()
  setOffline(false)
  window.history.replaceState(null, '', '/')
  stubMatchMedia(true)
  vi.stubGlobal('fetch', createFakeApi())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
