import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { changePassword, openVault, WrongSecretError } from '../lib/vault-crypto'
import type { VaultKeys } from '../types'
import { Dialog } from './Dialog'
import { NewPasswordFields } from './NewPasswordFields'
import { PasswordField } from './PasswordField'

interface Props {
  keys: VaultKeys
  onOpen: (keys: VaultKeys, key: CryptoKey) => void
  onDeleted: () => void
}

/** Mở kho bằng mật khẩu chính, hoặc bằng mã khôi phục kèm mật khẩu chính mới. */
export function VaultUnlock({ keys, onOpen, onDeleted }: Props) {
  const codeId = useId()
  const [recovering, setRecovering] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [deleting, setDeleting] = useState(false)

  const submit = useMutation({
    mutationFn: async () => {
      if (!recovering) return { keys, key: await openVault(keys, password) }
      const changed = await changePassword(keys, { recoveryCode }, password)
      await api('PATCH', '/vault', { passwordKey: changed.passwordKey })
      return { keys: { ...keys, passwordKey: changed.passwordKey }, key: changed.key }
    },
    onSuccess: (result) => onOpen(result.keys, result.key),
  })
  const remove = useMutation({
    mutationFn: () => api('DELETE', '/vault'),
    onSuccess: onDeleted,
  })

  const wrongSecret = recovering ? 'Mã khôi phục chưa đúng.' : 'Mật khẩu chính chưa đúng.'

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit.mutate()
  }

  const switchMode = () => {
    setRecovering(!recovering)
    setPassword('')
    setConfirmation('')
    submit.reset()
  }

  return (
    <div className="vault-gate stack">
      <form className="card stack" onSubmit={handleSubmit}>
        <div>
          <h1>{recovering ? 'Đặt lại mật khẩu chính' : 'Kho đang khóa'}</h1>
          <p>
            {recovering
              ? 'Nhập mã khôi phục bạn đã cất lúc tạo kho. Dữ liệu trong kho vẫn giữ nguyên.'
              : 'Nhập mật khẩu chính để xem tài khoản và tài liệu của bạn.'}
          </p>
        </div>
        {recovering ? (
          <>
            <div className="form-field">
              <label htmlFor={codeId}>Mã khôi phục</label>
              <input
                id={codeId}
                className="input"
                value={recoveryCode}
                onChange={(event) => setRecoveryCode(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                autoFocus
                required
              />
            </div>
            <NewPasswordFields
              value={password}
              confirmation={confirmation}
              onChange={setPassword}
              onConfirmationChange={setConfirmation}
            />
          </>
        ) : (
          <PasswordField
            label="Mật khẩu chính"
            value={password}
            onChange={setPassword}
            autoComplete="off"
            autoFocus
            required
          />
        )}
        {submit.error && (
          <p className="form-error" role="alert">
            {submit.error instanceof WrongSecretError ? wrongSecret : submit.error.message}
          </p>
        )}
        <button className="button button-primary" disabled={submit.isPending}>
          {recovering ? 'Đặt lại và mở kho' : 'Mở kho'}
        </button>
      </form>
      <div className="vault-gate-links">
        <button className="text-button" onClick={switchMode}>
          {recovering ? 'Quay lại nhập mật khẩu chính' : 'Quên mật khẩu chính?'}
        </button>
        {recovering && (
          <button className="text-button text-button-danger" onClick={() => setDeleting(true)}>
            Mất cả mã khôi phục? Xóa kho
          </button>
        )}
      </div>

      {deleting && (
        <Dialog
          title="Xóa kho riêng?"
          submitLabel="Xóa kho"
          danger
          pending={remove.isPending}
          error={remove.error?.message}
          onSubmit={() => remove.mutate()}
          onClose={() => setDeleting(false)}
        >
          <p>
            Toàn bộ tài khoản và tài liệu trong kho sẽ mất hẳn. Sau đó bạn tạo được kho mới, còn
            trống.
          </p>
        </Dialog>
      )}
    </div>
  )
}
