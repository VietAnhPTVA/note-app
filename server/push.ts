import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { generateVAPIDKeys, sendNotification, WebPushError, type VapidKeys } from 'web-push'
import type { Reminder } from '../src/lib/reminders.ts'

/** Dịch vụ push giữ lời nhắc ít nhất chừng này, kể cả khi sắp hết hạn. */
const MIN_TTL_SECONDS = 60
const TIMEOUT_MS = 10_000

export interface PushTarget {
  endpoint: string
  p256dh: string
  auth: string
}

export interface PushSender {
  publicKey: string
  /** Trả về false khi thiết bị đã hủy đăng ký, các lỗi khác thì ném ra. */
  send: (target: PushTarget, notice: Reminder) => Promise<boolean>
}

/**
 * Lời nhắc chưa kịp tới máy bị lời nhắc sau cùng topic thay thế. Nhắc tổng hợp chỉ cần bản mới nhất,
 * còn báo giờ từng việc thì mỗi việc một topic để không đè nhau.
 */
export const getTopic = ({ kind, tag }: Reminder) =>
  kind === 'slot' || kind === 'review' ? 'reminder' : createHash('sha256').update(tag).digest('base64url').slice(0, 32)

/** Mạng hoặc dịch vụ push trục trặc thì đáng gửi lại, yêu cầu bị từ chối thì không. */
export const isTemporary = (error: unknown) =>
  !(error instanceof WebPushError) || error.statusCode >= 500 || error.statusCode === 429

export function createPushSender({ publicKey, privateKey }: VapidKeys, appUrl: string): PushSender {
  // Dịch vụ push cần một địa chỉ để liên hệ, và Apple từ chối địa chỉ localhost.
  const subject = appUrl.startsWith('https:') ? appUrl : 'mailto:note@example.com'
  return {
    publicKey,
    send: async ({ endpoint, p256dh, auth }, notice) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(notice), {
          vapidDetails: { subject, publicKey, privateKey },
          TTL: Math.max(MIN_TTL_SECONDS, Math.round((notice.expiresAt - Date.now()) / 1000)),
          timeout: TIMEOUT_MS,
          // Android chỉ đánh thức máy đang ngủ khi mức khẩn là high.
          urgency: 'high',
          topic: getTopic(notice),
        })
        return true
      } catch (error) {
        if (error instanceof WebPushError && [404, 410].includes(error.statusCode)) return false
        throw error
      }
    },
  }
}

/** Lúc dev thì tự tạo khóa một lần rồi dùng mãi. Đổi khóa là các thiết bị phải đăng ký lại. */
export function readLocalVapidKeys(path: string): VapidKeys {
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'))
  const keys = generateVAPIDKeys()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(keys), { mode: 0o600 })
  return keys
}
