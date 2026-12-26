import { api } from './api'
import { getPomodoro } from './pomodoro'

let sending = false
let changed = false

/**
 * Hẹn máy chủ báo hết giờ theo trạng thái hiện tại của đồng hồ, đang dừng thì hủy hẹn. Gửi lần lượt
 * từng yêu cầu, để bấm chạy rồi dừng thật nhanh thì cái tới sau cùng vẫn là cái đúng.
 */
export async function syncPomodoroAlarm() {
  changed = true
  if (sending) return
  sending = true
  while (changed) {
    changed = false
    const { phase, endsAt } = getPomodoro()
    // Gửi thời gian còn lại chứ không gửi giờ, vì đồng hồ của máy có thể lệch với máy chủ.
    const remaining = endsAt === null ? null : Math.max(0, endsAt - Date.now())
    // Lỗi thì app đang mở vẫn tự báo, và có mạng lại sẽ hẹn lại.
    await api('PUT', '/pomodoro/alarm', { phase, remaining }).catch(() => undefined)
  }
  sending = false
}
