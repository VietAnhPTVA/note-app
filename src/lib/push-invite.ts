import type { ReminderPreferences } from '../../shared/reminders'
import type { DateKey, Task, TimeKey } from '../types'
import { getPushSupport, isPushBlocked } from './push'
import { getLead } from './reminders'

// Lưu theo máy, vì thông báo cũng bật riêng trên từng máy.
const STORAGE_KEY = 'note.pushInvite'
const MAX_INVITES = 2
const INVITE_GAP_MS = 7 * 24 * 60 * 60_000

interface InviteRecord {
  count: number
  /** Lần mời gần nhất, tính bằng ms. */
  at: number
  /** Lúc đó trình duyệt đang chặn thông báo. */
  blocked: boolean
}

function readRecord(): InviteRecord | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}

const saveRecord = (count: number) =>
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ count, at: Date.now(), blocked: isPushBlocked() } satisfies InviteRecord),
  )

/** Mời tối đa hai lần, cách nhau một tuần. Vừa bỏ chặn thì mời lại ngay để bật cho xong. */
export function canInvitePush() {
  // Địa chỉ http chỉ gặp lúc dev, người dùng không làm gì được.
  if (getPushSupport() === 'insecure') return false
  const record = readRecord()
  if (!record) return true
  if (record.blocked) return !isPushBlocked()
  return record.count < MAX_INVITES && Date.now() - record.at >= INVITE_GAP_MS
}

/** Ghi ngay lúc hiện, vì trên điện thoại người dùng có thể tắt hẳn app mà không bấm nút nào. */
export const recordInvite = () => saveRecord((readRecord()?.count ?? 0) + 1)

/** Người dùng tự tắt thông báo hoặc không cho phép thì thôi mời. */
export const stopInvites = () => saveRecord(MAX_INVITES)

/** Đã bật. Sau này đăng ký bị mất, ví dụ do đăng xuất, thì được mời lại. */
export const resetInvites = () => localStorage.removeItem(STORAGE_KEY)

/** Việc có giờ gần nhất còn được nhắc, để lời mời nói đúng việc người dùng đang chờ. */
export function getTaskToRemind(
  tasks: Task[],
  leadMinutes: ReminderPreferences['leadMinutes'],
  today: DateKey,
  time: TimeKey,
) {
  const startOf = (task: Task) => `${task.date} ${task.time}`
  const now = `${today} ${time}`
  return tasks
    .filter((task) => task.time && !task.done && startOf(task) > now && getLead(task, leadMinutes) !== null)
    .reduce<Task | null>(
      (first, task) => (first && startOf(first) <= startOf(task) ? first : task),
      null,
    )
}
