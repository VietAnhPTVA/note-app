// Không dùng crypto.randomUUID vì hàm này không có khi mở app qua http bằng IP trong mạng LAN.
export function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
