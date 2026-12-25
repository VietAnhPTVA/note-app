import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { createFakeApi } from './test-api'

// jsdom chưa hỗ trợ showModal.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', createFakeApi())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
