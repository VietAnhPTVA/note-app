import { Download } from 'lucide-react'
import { useId } from 'react'
import supportQr from '../assets/support-qr.jpg'
import { CopyButton } from './CopyButton'

/** Phải khớp với mã QR trong ảnh `support-qr.jpg`, đổi tài khoản thì đổi cả hai. */
const ACCOUNT = { bank: 'ACB', number: '45148867', name: 'PHAM TRAN VIET ANH' }

interface Props {
  onClose: () => void
}

export function SupportDialog({ onClose }: Props) {
  const titleId = useId()

  return (
    <dialog
      className="dialog support-dialog"
      aria-labelledby={titleId}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onClose={onClose}
    >
      <img src={supportQr} width={914} height={1936} alt="Mã QR chuyển khoản cho tác giả" />
      <div className="stack">
        <h2 id={titleId}>Ủng hộ tác giả</h2>
        <p>
          Nếu thấy BusyBamboo có ích, bạn có thể ủng hộ tác giả một khoản tùy ý. Không ủng hộ thì
          bạn vẫn dùng app như bình thường.
        </p>
        <p>
          Quét mã bằng app ngân hàng. Đang dùng điện thoại thì tải ảnh về rồi chọn ảnh đó ở mục
          quét QR, hoặc sao chép số tài khoản.
        </p>
        <dl className="support-account">
          <dt>Ngân hàng</dt>
          <dd>{ACCOUNT.bank}</dd>
          <dt>Số tài khoản</dt>
          <dd>
            {ACCOUNT.number}
            <CopyButton value={ACCOUNT.number} label="Sao chép số tài khoản" />
          </dd>
          <dt>Chủ tài khoản</dt>
          <dd>{ACCOUNT.name}</dd>
        </dl>
        <div className="invite-actions">
          <a className="button button-primary" href={supportQr} download="ung-ho-busybamboo.jpg">
            <Download />
            Tải ảnh QR
          </a>
          <button className="button" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </dialog>
  )
}
