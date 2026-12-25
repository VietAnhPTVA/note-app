import { useId, useState } from 'react'
import type { SaveLogin } from '../hooks/useVaultItems'
import type { LoginData, VaultLogin } from '../types'
import { Dialog } from './Dialog'
import { PasswordField } from './PasswordField'

const EMPTY: LoginData = { kind: 'login', name: '', username: '', password: '', url: '', note: '' }

interface Props {
  /** Có thì sửa, bỏ trống thì thêm mới. */
  login?: VaultLogin
  save: SaveLogin
  onClose: () => void
}

export function LoginDialog({ login, save, onClose }: Props) {
  const id = useId()
  const [draft, setDraft] = useState<LoginData & { id?: string }>(login ?? EMPTY)
  const change = (changes: Partial<LoginData>) => setDraft((current) => ({ ...current, ...changes }))

  return (
    <Dialog
      title={login ? 'Sửa tài khoản' : 'Thêm tài khoản'}
      submitLabel="Lưu"
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={() =>
        save.mutate(
          { ...draft, name: draft.name.trim(), url: draft.url.trim() },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    >
      <div className="form-field">
        <label htmlFor={`${id}-name`}>Ứng dụng</label>
        <input
          id={`${id}-name`}
          className="input"
          value={draft.name}
          onChange={(event) => change({ name: event.target.value })}
          placeholder="Facebook"
          pattern=".*\S.*"
          title="Nhập tên ứng dụng"
          maxLength={100}
          autoComplete="off"
          autoFocus
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-username`}>Tên đăng nhập hoặc email</label>
        <input
          id={`${id}-username`}
          className="input"
          value={draft.username}
          onChange={(event) => change({ username: event.target.value })}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </div>
      <PasswordField
        label="Mật khẩu"
        value={draft.password}
        onChange={(password) => change({ password })}
        maxLength={500}
        autoComplete="new-password"
        required
      />
      <div className="form-field">
        <label htmlFor={`${id}-url`}>Địa chỉ web (không bắt buộc)</label>
        <input
          id={`${id}-url`}
          className="input"
          value={draft.url}
          onChange={(event) => change({ url: event.target.value })}
          placeholder="facebook.com"
          inputMode="url"
          maxLength={500}
          autoComplete="off"
        />
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-note`}>Ghi chú (không bắt buộc)</label>
        <textarea
          id={`${id}-note`}
          className="input"
          value={draft.note}
          onChange={(event) => change({ note: event.target.value })}
          rows={3}
          maxLength={2000}
        />
      </div>
    </Dialog>
  )
}
