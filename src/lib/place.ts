import { isValid } from 'date-fns'
import type { DateKey, View } from '../types'
import { fromKey } from './date'

/** Chỗ đang đứng trong app. null là mặc định: hôm nay, không gian cá nhân. */
interface Place {
  view: View
  date: DateKey | null
  organizationId: string | null
}

const isDateKey = (text: string | null): text is DateKey =>
  text !== null && /^\d{4}-\d{2}-\d{2}$/.test(text) && isValid(fromKey(text))

/** Việc cần mở bảng chọn, khi app được mở bằng cách bấm vào thông báo. */
export const readOpenedTask = () => new URLSearchParams(window.location.search).get('task')

/** App tự về trang Ngày khi `view` lạ, và về không gian cá nhân khi không thuộc tổ chức này. */
export function readPlace(): Place {
  const params = new URLSearchParams(window.location.search)
  const date = params.get('date')
  return {
    view: (params.get('view') ?? 'day') as View,
    date: isDateKey(date) ? date : null,
    organizationId: params.get('org'),
  }
}

/**
 * Ghi lên URL để tải lại trang vẫn ở chỗ cũ. Trang chủ thì URL trống.
 * Sang trang hoặc tổ chức khác thì thêm một bước cho nút Back, chỉ đổi ngày hoặc `replace` thì không.
 */
export function writePlace({ view, date, organizationId }: Place, replace: boolean) {
  const current = readPlace()
  const samePage = current.view === view && current.organizationId === organizationId
  const params = new URLSearchParams()
  if (view !== 'day') params.set('view', view)
  if (date) params.set('date', date)
  if (organizationId) params.set('org', organizationId)
  const { pathname, search } = window.location
  const nextSearch = params.size ? `?${params}` : ''
  if (nextSearch === search) return
  const method = replace || samePage ? 'replaceState' : 'pushState'
  window.history[method](null, '', pathname + nextSearch)
}
