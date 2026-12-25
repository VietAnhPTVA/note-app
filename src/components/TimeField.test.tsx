import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { TimeField } from './TimeField'

it('chọn được từng phút từ 00 đến 59, mở ra ở đúng phút đang đặt', async () => {
  const onChange = vi.fn()
  render(<TimeField id="gio" value="08:37" onChange={onChange} />)
  await userEvent.click(screen.getByRole('button', { name: 'Chọn giờ' }))

  const column = screen.getByRole('group', { name: 'Phút' })
  const minutes = within(column).getAllByRole('button')
  expect(minutes).toHaveLength(60)
  expect(minutes[59].textContent).toBe('59')
  expect(within(column).getByRole('button', { pressed: true }).textContent).toBe('37')
  expect(column.scrollTop).toBe(35 * 40)

  await userEvent.click(minutes[43])
  expect(onChange).toHaveBeenCalledWith('08:43')
})
