import { useState } from 'react'
import { useStorage } from '../hooks/useStorage'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatSize } from '../lib/file'
import { signOut } from '../lib/sign-out'
import { DeleteAccountDialog } from './DeleteAccountDialog'
import { LoadStatus } from './LoadStatus'
import { LunarSetting } from './LunarSetting'
import { StorageMeter } from './StorageMeter'

interface Props {
  /** Đang kết nối Google Calendar. */
  googleConnected: boolean
}

export function AccountView({ googleConnected }: Props) {
  const { user } = useWorkspace()
  const storage = useStorage()
  const [deleting, setDeleting] = useState(false)

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Tài khoản</h1>
          <p>Thông tin đăng nhập, dung lượng, ngày âm lịch và xóa tài khoản.</p>
        </div>
      </header>

      <div className="columns columns-even">
        <div className="stack">
          <section className="card notice">
            <h2>Đang đăng nhập</h2>
            <dl className="account-info">
              <div>
                <dt>Tên</dt>
                <dd>{user.name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
            </dl>
            <button className="button" onClick={signOut}>
              Đăng xuất
            </button>
          </section>

          <section className="card notice">
            <h2>Dung lượng</h2>
            {storage.data ? (
              <>
                <StorageMeter usage={storage.data} owner="Bạn" />
                <dl className="account-info">
                  <div>
                    <dt>File trong Kho riêng</dt>
                    <dd>{formatSize(storage.data.fileBytes)}</dd>
                  </div>
                  <div>
                    <dt>Việc, ý tưởng, ghi chú, lịch học, tài khoản đã lưu</dt>
                    <dd>{formatSize(storage.data.dataBytes)}</dd>
                  </div>
                </dl>
                <p className="hint">Mỗi nhóm có dung lượng riêng, không tính vào đây.</p>
              </>
            ) : (
              <LoadStatus query={storage} onlineOnly="Dung lượng" />
            )}
          </section>
        </div>

        <div className="stack">
          <LunarSetting />
          <section className="card notice">
            <h2>Xóa tài khoản</h2>
            <ul className="plain-list">
              <li>
                Xóa hẳn việc cá nhân, lịch học, ý tưởng, ghi chú và Kho riêng. Không khôi phục được.
              </li>
              <li>Việc và tài liệu bạn đã thêm vào nhóm vẫn ở lại với nhóm.</li>
              {googleConnected && (
                <li>
                  App ngắt kết nối Google Calendar. Lịch BusyBamboo vẫn còn bên Google, bạn tự xóa ở đó.
                </li>
              )}
            </ul>
            <button className="button button-danger-text" onClick={() => setDeleting(true)}>
              Xóa tài khoản
            </button>
          </section>
        </div>
      </div>

      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
    </div>
  )
}
