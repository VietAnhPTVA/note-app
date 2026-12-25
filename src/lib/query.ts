import { QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './api'

export const createQueryClient = () =>
  new QueryClient({
    queryCache: new QueryCache({
      // Phiên hết hạn hoặc đã đăng xuất ở tab khác: tải lại để về màn đăng nhập.
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) window.location.reload()
      },
    }),
    defaultOptions: {
      // 'always' để mất mạng thì báo lỗi ngay, thay vì âm thầm chờ rồi mất khi đóng tab.
      queries: { networkMode: 'always', retry: 1 },
      mutations: { networkMode: 'always' },
    },
  })
