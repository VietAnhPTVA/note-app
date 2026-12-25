import { useState } from 'react'

const COPIED_MS = 2000

interface Props {
  invitationId: string
}

export function CopyInviteLink({ invitationId }: Props) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const link = `${window.location.origin}/?invite=${invitationId}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setStatus('copied')
      setTimeout(() => setStatus('idle'), COPIED_MS)
    } catch {
      // Trình duyệt chặn clipboard, ví dụ khi mở app qua http bằng IP: hiện link để tự chép.
      setStatus('manual')
    }
  }

  if (status === 'manual') {
    return (
      <input
        className="input"
        value={link}
        aria-label="Link mời"
        onFocus={(event) => event.target.select()}
        autoFocus
        readOnly
      />
    )
  }

  return (
    <button className="button" onClick={copy}>
      <span aria-live="polite">{status === 'copied' ? 'Đã sao chép' : 'Sao chép link'}</span>
    </button>
  )
}
