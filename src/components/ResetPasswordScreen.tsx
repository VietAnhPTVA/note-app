import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { authClient, InvalidTokenError, unwrap } from '../lib/auth'
import { AuthBrand } from './AuthBrand'
import { ForgotPasswordScreen } from './ForgotPasswordScreen'
import { PasswordField } from './PasswordField'

interface Props {
  /** null khi máy chủ báo link đã hết hạn hoặc đã dùng. */
  token: string | null
}

// Đổi mật khẩu xong thì mọi phiên cũ bị xóa, nên tải lại trang để bỏ phiên và dữ liệu đang giữ.
const goToSignIn = () => window.location.assign(window.location.pathname)

export function ResetPasswordScreen({ token }: Props) {
  const [password, setPassword] = useState('')
  const [isRequesting, setIsRequesting] = useState(false)

  const reset = useMutation({
    mutationFn: (validToken: string) =>
      unwrap(authClient.resetPassword({ newPassword: password, token: validToken })),
  })

  if (isRequesting) return <ForgotPasswordScreen onBack={goToSignIn} />

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (token) reset.mutate(token)
  }

  const renderCard = () => {
    if (!token || reset.error instanceof InvalidTokenError) {
      return (
        <div className="card stack" role="alert">
          <div>
            <h1>Link không còn dùng được</h1>
            <p>Link đã hết hạn hoặc đã được dùng. Lần mở này chưa đổi mật khẩu của bạn.</p>
          </div>
          <button className="button button-primary" onClick={() => setIsRequesting(true)}>
            Gửi link mới
          </button>
        </div>
      )
    }
    if (reset.isSuccess) {
      return (
        <div className="card stack" role="status">
          <div>
            <h1>Đã đổi mật khẩu</h1>
            <p>
              Mọi thiết bị đã được đăng xuất, bạn đăng nhập lại bằng mật khẩu mới. Mật khẩu chính của
              kho riêng không thay đổi.
            </p>
          </div>
          <button className="button button-primary" onClick={goToSignIn}>
            Đăng nhập
          </button>
        </div>
      )
    }
    return (
      <form className="card stack" onSubmit={handleSubmit}>
        <h1>Đặt mật khẩu mới</h1>
        <PasswordField
          label="Mật khẩu mới"
          hint="Ít nhất 8 ký tự"
          value={password}
          onChange={setPassword}
          placeholder="Tạo mật khẩu"
          autoComplete="new-password"
          minLength={8}
          autoFocus
          required
        />
        {reset.error && (
          <p className="form-error" role="alert">
            {reset.error.message}
          </p>
        )}
        <button className="button button-primary" disabled={reset.isPending}>
          Lưu mật khẩu
        </button>
      </form>
    )
  }

  return (
    <main className="auth">
      <AuthBrand />
      {renderCard()}
    </main>
  )
}
