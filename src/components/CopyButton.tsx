import { Check, Copy, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

const RESET_MS = 2000
const ICONS = { idle: Copy, copied: Check, failed: TriangleAlert }

interface Props {
  value: string
  /** Tên nút khi chưa bấm, ví dụ "Sao chép mật khẩu". */
  label: string
  /** Ghi tên nút cạnh icon, cho chỗ mà sao chép là việc chính. */
  showLabel?: boolean
}

export function CopyButton({ value, label, showLabel }: Props) {
  const [status, setStatus] = useState<keyof typeof ICONS>('idle')
  const Icon = ICONS[status]
  const labels = { idle: label, copied: 'Đã sao chép', failed: 'Trình duyệt chặn sao chép' }

  const copy = async () => {
    const copied = await navigator.clipboard.writeText(value).then(
      () => true,
      () => false,
    )
    setStatus(copied ? 'copied' : 'failed')
    setTimeout(() => setStatus('idle'), RESET_MS)
  }

  return (
    <button
      type="button"
      className={showLabel ? 'button copy-button' : 'icon-button copy-button'}
      data-status={status}
      aria-label={labels[status]}
      title={labels[status]}
      onClick={copy}
    >
      <Icon />
      {showLabel && labels[status]}
    </button>
  )
}
