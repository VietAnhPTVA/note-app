import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { findSuccessor } from '../../shared/organizations'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import { DELETED_PATH } from '../lib/auth'
import { signOut } from '../lib/sign-out'
import { Dialog } from './Dialog'
import { PasswordField } from './PasswordField'

interface Props {
  onClose: () => void
}

export function DeleteAccountDialog({ onClose }: Props) {
  const { user, organizations } = useWorkspace()
  const [password, setPassword] = useState('')
  const owned = organizations.filter((organization) => organization.role === 'owner')

  const remove = useMutation({
    mutationFn: () => api('POST', '/account/delete', { password }),
    onSuccess: async () => {
      // Tài khoản đã mất. Dọn phiên trên máy này không xong thì vẫn phải rời khỏi app.
      await signOut().catch(() => undefined)
      // Tải lại từ đầu để dữ liệu của tài khoản không còn trong bộ nhớ của tab.
      window.location.replace(DELETED_PATH)
    },
  })

  return (
    <Dialog
      title="Xóa tài khoản?"
      submitLabel="Xóa tài khoản"
      danger
      pending={remove.isPending || remove.isSuccess}
      error={remove.error?.message}
      onSubmit={() => remove.mutate()}
      onClose={onClose}
    >
      <p>
        Mọi dữ liệu cá nhân của <strong>{user.email}</strong> bị xóa ngay và không khôi phục được.
      </p>
      {owned.length > 0 && (
        <div>
          <p>Nhóm bạn đang làm chủ:</p>
          <ul className="plain-list">
            {owned.map(({ id, name, members }) => {
              const successor = findSuccessor(members, user.id)
              return (
                <li key={id}>
                  <strong>{name}</strong>:{' '}
                  {successor
                    ? `${successor.name} (${successor.email}) thành chủ sở hữu`
                    : 'bị xóa cùng việc và tài liệu, vì chỉ có mình bạn'}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <PasswordField
        label="Mật khẩu đăng nhập"
        hint={'Nhập mật khẩu để xác nhận. Quên thì đăng xuất rồi bấm “Quên mật khẩu?”.'}
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        autoFocus
        required
      />
    </Dialog>
  )
}
