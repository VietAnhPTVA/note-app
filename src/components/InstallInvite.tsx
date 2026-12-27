import { useEffect } from 'react'
import { useInstall } from '../hooks/useInstall'
import { isIos } from '../lib/install'
import { recordInstallInvite } from '../lib/install-invite'
import { Sheet } from './Sheet'

interface Props {
  onInstall: () => void
  onClose: () => void
}

/** Bảng mời thêm app lúc mới mở app trên điện thoại, cho người chưa biết là thêm được. */
export function InstallInvite({ onInstall, onClose }: Props) {
  const { oneTap } = useInstall()
  useEffect(recordInstallInvite, [])

  return (
    <Sheet title="Thêm BusyBamboo vào màn hình chính" onClose={onClose}>
      <div className="install-invite">
        <img src="/icon-192.png" width={64} height={64} alt="" />
        <p>
          Lần sau chỉ cần bấm biểu tượng này là mở app, không cần tìm lại link.
          {isIos() && ' Trên iPhone, thêm xong mới nhận được thông báo nhắc việc.'}
        </p>
      </div>
      <div className="sheet-buttons">
        <button className="button" onClick={onClose}>
          Để sau
        </button>
        <button
          className="button button-primary"
          onClick={() => {
            onClose()
            onInstall()
          }}
        >
          {oneTap ? 'Cài app' : 'Xem cách thêm'}
        </button>
      </div>
    </Sheet>
  )
}
