import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { AdminStats, AdminUserPage } from '../../shared/admin'
import { api } from '../lib/api'

const PATH = '/admin'

/** Người đang đăng nhập có xem được trang thống kê người dùng không. */
export function useAdmin() {
  const query = useQuery({
    queryKey: [PATH],
    queryFn: () => api<{ isAdmin: boolean }>('GET', PATH),
  })
  return { isAdmin: query.data?.isAdmin ?? false, query }
}

export function useAdminStats() {
  const path = `${PATH}/stats`
  return useQuery({ queryKey: [path], queryFn: () => api<AdminStats>('GET', path) })
}

/** Đổi trang hay từ khóa thì giữ danh sách cũ cho tới khi có danh sách mới, để thẻ không nhảy. */
export function useAdminUsers(search: string, page: number) {
  const path = `${PATH}/users`
  return useQuery({
    queryKey: [path, search, page],
    queryFn: () => api<AdminUserPage>('POST', path, { search, page }),
    placeholderData: keepPreviousData,
  })
}
