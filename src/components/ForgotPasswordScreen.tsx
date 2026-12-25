import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { authClient, unwrap } from '../lib/auth'
import { AuthBrand } from './AuthBrand'

interface Props {
  initialEmail?: string
  onBack: () => void
}

export function ForgotPasswordScreen({ initialEmail = '', onBack }: Props) {
  const id = useId()
  const [email, setEmail] = useState(initialEmail)

  const request = useMutation({
    mutationFn: (address: string) =>
      unwrap(authClient.requestPasswordReset({ email: address })),
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    request.mutate(email.trim())
  }

  return (
    <main className="auth">
      <AuthBrand />
      {request.isSuccess ? (
        <div className="card stack" role="status">
          <div>
            <h1>Kiểm tra email</h1>
            <p>
              Nếu {request.variables} đã đăng ký, link đặt lại mật khẩu sẽ được gửi tới đó. Link dùng
              được trong 1 giờ.
            </p>
          </div>
          <p>
            <strong>Chưa thấy thư? Bạn mở mục Thư rác (Spam).</strong> Có thư của BusyBamboo ở đó thì bấm
            “Không phải thư rác” rồi mở link.
          </p>
          <button className="button" onClick={() => request.reset()}>
            Gửi lại hoặc đổi email
          </button>
        </div>
      ) : (
        <form className="card stack" onSubmit={handleSubmit}>
          <div>
            <h1>Quên mật khẩu</h1>
            <p>Nhập email đã đăng ký, link đặt lại mật khẩu sẽ được gửi tới đó.</p>
          </div>
          <div className="form-field">
            <label htmlFor={id}>Email</label>
            <input
              id={id}
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ban@example.com"
              autoComplete="email"
              autoFocus
              required
            />
          </div>
          {request.error && (
            <p className="form-error" role="alert">
              {request.error.message}
            </p>
          )}
          <button className="button button-primary" disabled={request.isPending}>
            Gửi link
          </button>
        </form>
      )}
      <p className="auth-switch">
        <button onClick={onBack}>Quay lại đăng nhập</button>
      </p>
    </main>
  )
}
