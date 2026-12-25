import { ChevronDown, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { toWebUrl } from '../lib/url'
import type { VaultLogin } from '../types'
import { CopyButton } from './CopyButton'

interface Props {
  login: VaultLogin
  onEdit: () => void
  onRemove: () => void
}

export function LoginItem({ login, onEdit, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  const [visible, setVisible] = useState(false)
  const url = toWebUrl(login.url)

  return (
    <li>
      <div className="login-row">
        <button
          className="login-trigger"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open)
            setVisible(false)
          }}
        >
          <ChevronDown />
          <span className="member-text">
            <strong className="truncate">{login.name}</strong>
            {login.username && <span className="truncate">{login.username}</span>}
          </span>
        </button>
        <CopyButton value={login.password} label={`Sao chép mật khẩu ${login.name}`} />
      </div>

      {open && (
        <div className="login-details">
          <dl>
            {login.username && (
              <div>
                <dt>Tên đăng nhập</dt>
                <dd>{login.username}</dd>
                <CopyButton value={login.username} label="Sao chép tên đăng nhập" />
              </div>
            )}
            <div>
              <dt>Mật khẩu</dt>
              <dd className="login-password">{visible ? login.password : '••••••••••'}</dd>
              <button
                className="icon-button"
                aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {login.url && (
              <div>
                <dt>Địa chỉ web</dt>
                <dd>
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer">
                      {login.url}
                    </a>
                  ) : (
                    login.url
                  )}
                </dd>
              </div>
            )}
            {login.note && (
              <div>
                <dt>Ghi chú</dt>
                <dd className="login-note">{login.note}</dd>
              </div>
            )}
          </dl>
          <div className="form-actions">
            <button className="button button-danger-text" onClick={onRemove}>
              Xóa
            </button>
            <button className="button" onClick={onEdit}>
              Sửa
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
