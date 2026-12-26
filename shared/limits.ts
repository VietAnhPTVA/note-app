/** Giới hạn dùng chung cho giao diện và máy chủ. */
const MB = 1024 * 1024

export const MAX_FILE_BYTES = 10 * MB
/** Tổng dung lượng của mỗi kho cá nhân, mỗi tổ chức. Để nhỏ vì database miễn phí chỉ có 1 GB. */
export const MAX_TOTAL_BYTES = 20 * MB
/** Phần dôi ra khi mã hóa một file: iv và thẻ xác thực của AES-GCM. */
export const ENCRYPTION_OVERHEAD_BYTES = 28
/** Ảnh thu nhỏ do trình duyệt tạo lúc tải lên, thường chỉ khoảng 10 KB. */
export const MAX_THUMBNAIL_BYTES = 48 * 1024

/** Link mời chung tự hết hạn sau số ngày này. */
export const INVITE_LINK_DAYS = 7
/** Bằng `membershipLimit` mặc định của Better Auth, để hai cách mời có cùng giới hạn. */
export const MAX_MEMBERS = 100
