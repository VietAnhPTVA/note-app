import { useQuery } from '@tanstack/react-query'
import type { AdminStats } from '../../shared/admin'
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
