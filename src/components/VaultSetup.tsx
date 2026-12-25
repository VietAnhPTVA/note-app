import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { saveFile } from '../lib/file'
import { createVault } from '../lib/vault-crypto'
import type { VaultKeys } from '../types'
import { CopyButton } from './CopyButton'
import { NewPasswordFields } from './NewPasswordFields'

interface Props {
  onCreated: (keys: VaultKeys, key: CryptoKey) => void
}

/** Kho chỉ được tạo trên máy chủ sau khi người dùng đã xem và cất mã khôi phục. */
export function VaultSetup({ onCreated }: Props) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saved, setSaved] = useState(false)

  const prepare = useMutation({ mutationFn: () => createVault(password) })
  const draft = prepare.data
  const create = useMutation({
    mutationFn: ({ keys }: NonNullable<typeof draft>) => api('POST', '/vault', keys),
    onSuccess: (_data, { keys, key }) => onCreated(keys, key),
  })
  const error = prepare.error ?? create.error

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (draft) create.mutate(draft)
    else prepare.mutate()
  }

  const downloadCode = (code: string) =>
    saveFile(new TextEncoder().encode(`Mã khôi phục kho riêng BusyBamboo:\n${code}\n`), 'ma-khoi-phuc-busybamboo.txt')

  return (
    <form className="card stack vault-gate" onSubmit={handleSubmit}>
      {draft ? (
        <>
          <div>
            <h1>Cất mã khôi phục</h1>
            <p>
              Quên mật khẩu chính thì đây là cách duy nhất để mở lại kho. Mã chỉ hiện một lần, bạn
              cất ở nơi khác ngoài app này.
            </p>
          </div>
          <div className="recovery-code">
            <code>{draft.recoveryCode}</code>
            <CopyButton value={draft.recoveryCode} label="Sao chép mã khôi phục" />
          </div>
          <button
            type="button"
            className="button"
            onClick={() => downloadCode(draft.recoveryCode)}
          >
            Tải mã về máy
          </button>
          <label className="check-row">
            <input
              type="checkbox"
              className="checkbox"
              checked={saved}
              onChange={(event) => setSaved(event.target.checked)}
            />
            Tôi đã cất mã khôi phục
          </label>
        </>
      ) : (
        <>
          <div>
            <h1>Tạo kho riêng</h1>
            <p>
              Nơi cất tài khoản, mật khẩu và tài liệu quan trọng. Dữ liệu được mã hóa ngay trên máy
              bạn bằng mật khẩu chính, máy chủ không đọc được.
            </p>
          </div>
          <NewPasswordFields
            value={password}
            confirmation={confirmation}
            onChange={setPassword}
            onConfirmationChange={setConfirmation}
          />
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error.message}
        </p>
      )}
      <button
        className="button button-primary"
        disabled={prepare.isPending || create.isPending || (draft && !saved)}
      >
        {draft ? 'Tạo kho' : 'Tiếp tục'}
      </button>
    </form>
  )
}
