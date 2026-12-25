import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { createQueryClient } from '../lib/query'
import { CreateOrganizationDialog } from './CreateOrganizationDialog'

// authClient giữ `fetch` từ lúc import nên phải thay trước đó.
const authFetch = vi.hoisted(() => (globalThis.fetch = vi.fn<typeof fetch>()))

const nameField = () => screen.getByLabelText<HTMLInputElement>('Tên nhóm')

it('mẫu điền sẵn tên, thêm mẫu lỗi thì bấm lại không tạo nhóm thứ hai', async () => {
  authFetch.mockImplementation(async () => Response.json({ id: 'org' }))
  const send = vi.fn(async (_path: string, _init: RequestInit) => new Response(null, { status: 204 }))
  send.mockResolvedValueOnce(Response.json({ message: 'Máy chủ gặp lỗi' }, { status: 500 }))
  vi.stubGlobal('fetch', send)
  const onCreated = vi.fn()
  render(
    <QueryClientProvider client={createQueryClient()}>
      <CreateOrganizationDialog onCreated={onCreated} onClose={() => {}} />
    </QueryClientProvider>,
  )

  await userEvent.click(screen.getByLabelText('Ở ghép'))
  expect(nameField().value).toBe('Ở ghép')
  await userEvent.clear(nameField())
  await userEvent.type(nameField(), 'Phòng 302')
  await userEvent.click(screen.getByLabelText('Gia đình'))
  expect(nameField().value).toBe('Phòng 302')
  expect(screen.getByText('Đi chợ cho cả tuần')).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Tạo nhóm' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Máy chủ gặp lỗi')
  await userEvent.click(screen.getByRole('button', { name: 'Tạo nhóm' }))
  await waitFor(() => expect(onCreated.mock.calls[0]?.[0]).toBe('org'))

  const creates = authFetch.mock.calls.filter(([url]) => String(url).includes('/organization/create'))
  expect(creates).toHaveLength(1)
  expect(JSON.parse(String(send.mock.lastCall?.[1].body))).toMatchObject({
    organizationId: 'org',
    template: 'family',
  })
})
