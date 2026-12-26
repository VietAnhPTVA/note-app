import { useState } from 'react'
import { useWorkspace } from '../hooks/useWorkspace'
import { signOut } from '../lib/sign-out'
import { DeleteAccountDialog } from './DeleteAccountDialog'

interface Props {
  /** Đang kết nối Google Calendar. */
  googleConnected: boolean
}

export function AccountView({ googleConnected }: Props) {
  const { user } = useWorkspace()
  const [deleting, setDeleting] = useState(false)

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Tài khoản</h1>
          <p>Thông tin đăng nhập và xóa tài khoản.</p>
        </div>
      </header>

      <div className="columns columns-even">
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

      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
    </div>
  )
}
