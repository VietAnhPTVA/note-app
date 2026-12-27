/**
 * Vì sao lần đồng bộ gần nhất chưa xong. `expired` và `calendar_deleted` thì phải kết nối lại,
 * `failed` và `storage_full` thì máy chủ tự thử lại.
 */
export type SyncError = 'expired' | 'calendar_deleted' | 'storage_full' | 'failed'

export interface GoogleCalendarStatus {
  /** Máy chủ đã có OAuth client của Google hay chưa. */
  configured: boolean
  connected: boolean
  /** Tài khoản Google đang nối, hoặc đã nối lần trước. */
  email: string | null
  /** Lúc đồng bộ xong gần nhất, dạng ISO. */
  syncedAt: string | null
  error: SyncError | null
  /** Tên các sự kiện có kiểu lặp lại mà app chưa có. */
  unsupported: string[]
}

/** Kết quả Google trả về sau khi người dùng bấm kết nối, nằm ở `?google=` trên URL. */
export const CONNECT_RESULTS = ['connected', 'denied', 'failed'] as const
export type ConnectResult = (typeof CONNECT_RESULTS)[number]
