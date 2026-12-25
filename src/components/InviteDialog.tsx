import { useId, useState } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { QrCode } from './QrCode'

const COPIED_MS = 2000

interface Props {
  invitationId: string
  email: string
  organizationName: string
  onClose: () => void
}

/** Mọi cách gửi một lời mời: bảng chia sẻ của điện thoại, sao chép link, quét mã QR. */
export function InviteDialog({ invitationId, email, organizationName, onClose }: Props) {
  const titleId = useId()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  // Bảng chia sẻ trên máy tính thường không có Zalo, Messenger, nên ở đó chỉ mời sao chép link.
  const isTouch = useMediaQuery('(pointer: coarse)')
  const canShare = isTouch && 'share' in navigator
  const link = `${window.location.origin}/?invite=${invitationId}`

  const share = () => {
    const text = `Mời bạn vào nhóm “${organizationName}” trên BusyBamboo. Đăng nhập hoặc đăng ký bằng email ${email} để tham gia:`
    // Người dùng đóng bảng chia sẻ cũng ném lỗi, link vẫn còn nút sao chép bên dưới.
    navigator.share({ text, url: link }).catch(() => {})
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopyStatus('copied')
      setTimeout(() => setCopyStatus('idle'), COPIED_MS)
    } catch {
      // Trình duyệt chặn clipboard, ví dụ khi mở app qua http bằng IP: hiện link để tự chép.
      setCopyStatus('manual')
    }
  }

  return (
    <dialog
      className="dialog"
      aria-labelledby={titleId}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onClose={onClose}
    >
      <div className="stack">
        <h2 id={titleId}>Mời vào {organizationName}</h2>
        <p className="invite-note">
          Chỉ <strong>{email}</strong> dùng được link này, trong 7 ngày kể từ lúc mời.
        </p>
        <figure className="invite-qr">
          <QrCode value={link} label="Mã QR của link mời" />
          <figcaption className="hint">Cho họ quét mã này bằng camera điện thoại</figcaption>
        </figure>
        {copyStatus === 'manual' && (
          <input
            className="input"
            value={link}
            aria-label="Link mời"
            onFocus={(event) => event.target.select()}
            autoFocus
            readOnly
          />
        )}
        {!canShare && <p className="hint">Sao chép link rồi dán vào Zalo, Messenger hoặc email.</p>}
        <div className="invite-actions">
          {canShare && (
            <button className="button button-primary" onClick={share}>
              Gửi qua Zalo, Messenger
            </button>
          )}
          {copyStatus !== 'manual' && (
            <button className={canShare ? 'button' : 'button button-primary'} onClick={copy}>
              <span aria-live="polite">
                {copyStatus === 'copied' ? 'Đã sao chép' : 'Sao chép link'}
              </span>
            </button>
          )}
          <button className="button" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </dialog>
  )
}
