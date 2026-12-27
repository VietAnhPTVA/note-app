import { isInstallCardHidden, isInstalled } from './install'

/**
 * Tắt mọi lời mời thêm app: bảng lúc mở app và thẻ ở trang Ngày. Đổi thành false khi app đã lên
 * store. Mục trong Menu và trang Nhắc việc vẫn còn cho người dùng bản web.
 */
export const INVITES_INSTALL = true

// Lưu theo máy, vì mỗi máy cài riêng.
const STORAGE_KEY = 'note.installInvited'

/** Mỗi máy chỉ mời một lần. Đã cài hoặc đã đóng thẻ ở trang Ngày thì không mời. */
export const canInviteInstall = () =>
  INVITES_INSTALL &&
  !isInstalled() &&
  !isInstallCardHidden() &&
  localStorage.getItem(STORAGE_KEY) === null

/** Ghi ngay lúc hiện, vì người dùng có thể tắt hẳn trình duyệt mà không bấm nút nào. */
export const recordInstallInvite = () => localStorage.setItem(STORAGE_KEY, '1')
