import { Plus } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useVaultItems } from '../hooks/useVaultItems'
import { useStorage } from '../hooks/useStorage'
import { IDLE_MINUTES } from '../hooks/useVaultLock'
import { formatSize } from '../lib/file'
import type { VaultKeys, VaultLogin } from '../types'
import { ChangePasswordDialog } from './ChangePasswordDialog'
import { Dialog } from './Dialog'
import { FileSection } from './FileSection'
import { LoadStatus } from './LoadStatus'
import { LoginDialog } from './LoginDialog'
import { LoginItem } from './LoginItem'
import { StorageMeter } from './StorageMeter'

type OpenDialog =
  | { type: 'add' }
  | { type: 'edit'; login: VaultLogin }
  | { type: 'remove'; login: VaultLogin }
  | { type: 'password' }

interface Props {
  vaultKey: CryptoKey
  keys: VaultKeys
  onLock: () => void
  onPasswordChanged: (passwordKey: string) => void
}

export function VaultContents({ vaultKey, keys, onLock, onPasswordChanged }: Props) {
  const { query, saveLogin, remove, upload, download, loadThumbnail } = useVaultItems(vaultKey)
  const { data: usage } = useStorage()
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const [search, setSearch] = useState('')
  const removeLogin = useMutation({
    mutationFn: ({ id }: VaultLogin) => remove(id),
    onSuccess: () => setDialog(null),
  })

  const close = () => setDialog(null)
  const open = (next: OpenDialog) => {
    saveLogin.reset()
    removeLogin.reset()
    setDialog(next)
  }

  if (!query.data) return <LoadStatus query={query} onlineOnly="Kho riêng" />

  const { logins, documents, unreadable } = query.data
  const keyword = search.trim().toLowerCase()
  const found = logins.filter((login) =>
    `${login.name} ${login.username} ${login.url}`.toLowerCase().includes(keyword),
  )

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Kho riêng</h1>
          <p>Chỉ mình bạn đọc được. Tự khóa sau {IDLE_MINUTES} phút không dùng.</p>
        </div>
        <div className="form-actions">
          <button className="button" onClick={() => open({ type: 'password' })}>
            Đổi mật khẩu chính
          </button>
          <button className="button" onClick={onLock}>
            Khóa kho
          </button>
        </div>
      </header>

      {unreadable > 0 && (
        <p className="form-error" role="alert">
          {unreadable} mục trong kho bị hỏng nên không giải mã được.
        </p>
      )}

      <div className="columns columns-start">
        <section className="card">
          <div className="card-head">
            <h2>Tài khoản</h2>
            <button className="button button-primary" onClick={() => open({ type: 'add' })}>
              <Plus />
              Thêm tài khoản
            </button>
          </div>
          {logins.length > 0 && (
            <input
              type="search"
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo ứng dụng, tên đăng nhập"
              aria-label="Tìm tài khoản"
            />
          )}
          {found.length > 0 ? (
            <ul className="login-list">
              {found.map((login) => (
                <LoginItem
                  key={login.id}
                  login={login}
                  onEdit={() => open({ type: 'edit', login })}
                  onRemove={() => open({ type: 'remove', login })}
                />
              ))}
            </ul>
          ) : (
            <p className="empty">
              {logins.length > 0 ? 'Không có tài khoản nào khớp từ khóa' : 'Chưa có tài khoản nào'}
            </p>
          )}
        </section>

        <section className="card stack">
          <h2>Tài liệu</h2>
          {usage && <StorageMeter usage={usage} owner="Tài khoản" />}
          <FileSection
            files={documents.map((item) => ({
              id: item.id,
              name: item.name,
              detail: formatSize(item.size),
              removable: true,
              hasThumbnail: item.hasThumbnail ?? false,
            }))}
            emptyText="Chưa có tài liệu nào"
            onUpload={upload}
            onDownload={download}
            onLoadThumbnail={loadThumbnail}
            onRemove={remove}
          />
        </section>
      </div>

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <LoginDialog
          login={dialog.type === 'edit' ? dialog.login : undefined}
          save={saveLogin}
          onClose={close}
        />
      )}
      {dialog?.type === 'remove' && (
        <Dialog
          title={`Xóa tài khoản ${dialog.login.name}?`}
          submitLabel="Xóa tài khoản"
          danger
          pending={removeLogin.isPending}
          error={removeLogin.error?.message}
          onSubmit={() => removeLogin.mutate(dialog.login)}
          onClose={close}
        >
          <p>Tên đăng nhập và mật khẩu đã lưu sẽ mất hẳn, không khôi phục được.</p>
        </Dialog>
      )}
      {dialog?.type === 'password' && (
        <ChangePasswordDialog
          keys={keys}
          onChanged={(passwordKey) => {
            onPasswordChanged(passwordKey)
            close()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
