import {
  CONNECT_RESULTS,
  type GoogleCalendarStatus,
  type SyncError,
} from '../../shared/google-calendar'

export const GOOGLE_ERRORS: Record<SyncError, string> = {
  expired: 'Google không còn cho phép kết nối cũ. Bạn hãy kết nối lại, các việc vẫn còn nguyên.',
  calendar_deleted:
    'Lịch BusyBamboo trên Google đã bị xóa. Việc trong app vẫn còn, kết nối lại thì app tạo lịch mới.',
  failed: 'Lần đồng bộ gần nhất chưa xong. App sẽ tự thử lại sau ít phút.',
}

/** Lỗi mà app không tự khắc phục được, người dùng phải kết nối lại. */
export const needsReconnect = (
  status: GoogleCalendarStatus | undefined,
): status is GoogleCalendarStatus & { error: SyncError } =>
  Boolean(status?.error) && status?.error !== 'failed'

/** Kết quả nằm trên URL khi vừa từ trang của Google quay về. */
export function readConnectResult() {
  const result = new URLSearchParams(window.location.search).get('google')
  return CONNECT_RESULTS.find((item) => item === result) ?? null
}
