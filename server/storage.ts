import { sql, type AnyColumn, type SQL } from 'drizzle-orm'
import type { Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import {
  ENCRYPTION_OVERHEAD_BYTES,
  MAX_FILE_BYTES,
  MAX_THUMBNAIL_BYTES,
  MAX_TOTAL_BYTES,
} from '../shared/limits.ts'

export interface StorageLimits {
  fileBytes: number
  totalBytes: number
}

export const DEFAULT_LIMITS: StorageLimits = {
  fileBytes: MAX_FILE_BYTES + ENCRYPTION_OVERHEAD_BYTES,
  totalBytes: MAX_TOTAL_BYTES,
}

/** Chỗ cho các trường chữ và khung multipart đi kèm file. */
const FORM_OVERHEAD_BYTES = 128 * 1024

/** Ảnh thu nhỏ gửi kèm file, có thể không có. */
export const thumbnailSchema = z
  .instanceof(File)
  .refine((file) => file.size <= MAX_THUMBNAIL_BYTES + ENCRYPTION_OVERHEAD_BYTES)
  .optional()

const tooLarge = (c: Context) => c.json({ message: 'File quá lớn' }, 413)

/** Chặn sớm request quá lớn, trước khi đọc hết vào bộ nhớ. */
export const uploadLimit = ({ fileBytes }: StorageLimits) =>
  bodyLimit({ maxSize: fileBytes + FORM_OVERHEAD_BYTES, onError: tooLarge })

export const byteLength = (column: AnyColumn): SQL<number> =>
  sql`octet_length(${column})`.mapWith(Number)

export const totalBytes = (column: AnyColumn): SQL<number> =>
  sql`coalesce(sum(octet_length(${column})), 0)`.mapWith(Number)

/** Trả về response lỗi nếu file không còn chỗ, hoặc null nếu nhận được. */
export function rejectUpload(c: Context, file: File, usedBytes: number, limits: StorageLimits) {
  if (file.size > limits.fileBytes) return tooLarge(c)
  if (usedBytes + file.size > limits.totalBytes) {
    return c.json({ message: 'Kho đã hết dung lượng. Bạn xóa bớt file cũ rồi thử lại.' }, 413)
  }
  return null
}

/**
 * Luôn trả file dạng tải xuống. Nếu để trình duyệt mở thẳng, một file HTML do người khác tải lên
 * sẽ chạy được script trong phiên đăng nhập của người xem.
 */
export function sendFile(c: Context, content: Uint8Array, name = 'file') {
  return c.body(new Uint8Array(content), 200, {
    'content-type': 'application/octet-stream',
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, encodeCharacter)}`,
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-store',
  })
}

const encodeCharacter = (character: string) =>
  `%${character.charCodeAt(0).toString(16).toUpperCase()}`
