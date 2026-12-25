import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { changePassword, WrongSecretError } from '../lib/vault-crypto'
import type { VaultKeys } from '../types'
import { Dialog } from './Dialog'
import { NewPasswordFields } from './NewPasswordFields'
import { PasswordField } from './PasswordField'

interface Props {
  keys: VaultKeys
  onChanged: (passwordKey: string) => void
  onClose: () => void
}

export function ChangePasswordDialog({ keys, onChanged, onClose }: Props) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const change = useMutation({
    mutationFn: async () => {
      const { passwordKey } = await changePassword(keys, { password: current }, password)
      await api('PATCH', '/vault', { passwordKey })
      return passwordKey
    },
    onSuccess: onChanged,
  })
  const { error } = change

  return (
    <Dialog
      title="Đổi mật khẩu chính"
      submitLabel="Đổi mật khẩu"
      pending={change.isPending}
      error={error instanceof WrongSecretError ? 'Mật khẩu hiện tại chưa đúng.' : error?.message}
      onSubmit={() => change.mutate()}
      onClose={onClose}
    >
      <PasswordField
        label="Mật khẩu chính hiện tại"
        value={current}
        onChange={setCurrent}
        autoComplete="off"
        autoFocus
        required
      />
      <NewPasswordFields
        value={password}
        confirmation={confirmation}
        onChange={setPassword}
        onConfirmationChange={setConfirmation}
      />
      <p>Mã khôi phục cũ vẫn dùng được.</p>
    </Dialog>
  )
}
