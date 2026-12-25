const KB = 1024
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export const formatSize = (bytes: number) =>
  bytes < KB * KB ? `${number.format(bytes / KB)} KB` : `${number.format(bytes / KB / KB)} MB`

const TAIL_LENGTH = 6

/** Tách tên để rút gọn ở giữa: phần cuối luôn còn vài chữ và đuôi file. */
export function splitFileName(name: string) {
  const dot = name.lastIndexOf('.')
  const end = Math.max(0, (dot > 0 ? dot : name.length) - TAIL_LENGTH)
  // Đuôi quá dài thì không phải đuôi file, để cả tên tự rút gọn ở cuối.
  if (name.length - end > TAIL_LENGTH + 8) return [name, '']
  return [name.slice(0, end), name.slice(end)]
}

export function saveFile(content: Uint8Array<ArrayBuffer>, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Đợi trình duyệt đọc xong rồi mới thu hồi.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
