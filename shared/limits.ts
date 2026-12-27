/** Giới hạn dùng chung cho giao diện và máy chủ. */
const MB = 1024 * 1024

export const MAX_FILE_BYTES = 10 * MB
/**
 * Dung lượng của mỗi tài khoản, tính cả file lẫn việc, ý tưởng, ghi chú. Để nhỏ vì database miễn phí
 * chỉ có 1 GB. Muốn cho riêng ai nhiều hơn thì thêm dòng vào bảng `storage_limit`.
 */
export const ACCOUNT_BYTES = 20 * MB
/** Dung lượng của mỗi tổ chức, tính riêng, không trừ vào tài khoản của thành viên nào. */
export const ORGANIZATION_BYTES = 20 * MB
/** Số tổ chức một người được làm chủ. Không có mức này thì tạo thêm tổ chức là có thêm dung lượng. */
export const MAX_OWNED_ORGANIZATIONS = 5
/** Phần dôi ra khi mã hóa một file: iv và thẻ xác thực của AES-GCM. */
export const ENCRYPTION_OVERHEAD_BYTES = 28
/** Ảnh thu nhỏ do trình duyệt tạo lúc tải lên, thường chỉ khoảng 10 KB. */
export const MAX_THUMBNAIL_BYTES = 48 * 1024

/** Link mời chung tự hết hạn sau số ngày này. */
export const INVITE_LINK_DAYS = 7
/** Bằng `membershipLimit` mặc định của Better Auth, để hai cách mời có cùng giới hạn. */
export const MAX_MEMBERS = 100

export interface StorageUsage {
  limitBytes: number
  /** File và ảnh thu nhỏ. */
  fileBytes: number
  /** Việc, ý tưởng, ghi chú và mọi thứ không phải file. */
  dataBytes: number
}
