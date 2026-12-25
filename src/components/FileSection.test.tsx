import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../lib/query'
import { FileSection } from './FileSection'

const createFile = (name: string) => ({
  id: name,
  name,
  detail: '1 KB',
  removable: true,
  hasThumbnail: false,
})
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

function renderFiles(names: string[], content = '') {
  const load = vi.fn(async (_id: string) => new TextEncoder().encode(content))
  render(
    <QueryClientProvider client={createQueryClient()}>
      <FileSection
        files={names.map(createFile)}
        emptyText="Trống"
        onUpload={async () => {}}
        onDownload={load}
        onLoadThumbnail={load}
        onRemove={async () => {}}
      />
    </QueryClientProvider>,
  )
  return load
}

describe('xem file', () => {
  beforeEach(() => {
    URL.createObjectURL = () => 'blob:anh'
    URL.revokeObjectURL = () => {}
  })

  it('file HTML hiện nguyên mã, không chạy', async () => {
    renderFiles(['trang.html'], '<img src=x alt="lọt">Chào')
    await userEvent.click(button('Xem: trang.html'))
    expect(await screen.findByText('<img src=x alt="lọt">Chào')).toBeTruthy()
    expect(screen.queryByRole('img', { name: 'lọt' })).toBeNull()
  })

  it('chuyển qua lại giữa các ảnh, bỏ qua file loại khác', async () => {
    renderFiles(['mot.jpg', 'ghi-chu.txt', 'hai.png'])
    await userEvent.click(button('Xem: mot.jpg'))
    await screen.findByRole('img', { name: 'mot.jpg' })
    expect(button('Ảnh trước').disabled).toBe(true)

    await userEvent.click(button('Ảnh sau'))
    await screen.findByRole('img', { name: 'hai.png' })
    expect(button('Ảnh sau').disabled).toBe(true)
    await userEvent.keyboard('{ArrowLeft}')
    await screen.findByRole('img', { name: 'mot.jpg' })
  })

  it('loại chưa xem được thì không tải về máy cho tới khi bấm Tải xuống', async () => {
    const load = renderFiles(['bao-cao.docx'])
    await userEvent.click(button('Xem: bao-cao.docx'))
    expect(await screen.findByText('Loại file này chưa xem được trong app.')).toBeTruthy()
    expect(load).not.toHaveBeenCalled()
    await userEvent.click(screen.getAllByRole('button', { name: 'Tải xuống' })[0])
    expect(load).toHaveBeenCalledWith('bao-cao.docx')
  })
})
