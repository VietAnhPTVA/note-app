import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { authClient, readDeleted, unwrap } from '../lib/auth'
import type { Invite } from '../lib/invite'
import { AuthBrand } from './AuthBrand'
import { ForgotPasswordScreen } from './ForgotPasswordScreen'
import { PasswordField } from './PasswordField'

interface Props {
  /** Có khi mở app từ link mời. */
  inviteType?: Invite['type']
}

export function AuthScreen({ inviteType }: Props) {
  const id = useId()
  const [isSignUp, setIsSignUp] = useState(inviteType !== undefined)
  const [isForgot, setIsForgot] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deleted] = useState(readDeleted)

  // Xong thì useSession tự cập nhật và Root chuyển màn.
  const submit = useMutation({
    mutationFn: () => {
      const account = { email: email.trim(), password }
      return isSignUp
        ? unwrap(authClient.signUp.email({ ...account, name: name.trim() || account.email }))
        : unwrap(authClient.signIn.email(account))
    },
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit.mutate()
  }

  if (isForgot) {
    return (
      <ForgotPasswordScreen
        initialEmail={email}
        onBack={() => {
          setIsForgot(false)
          submit.reset()
        }}
      />
    )
  }

  return (
    <main className="auth">
      <AuthBrand />
      {deleted && (
        <p className="card auth-notice" role="status">
          Đã xóa tài khoản của bạn.
        </p>
      )}
      <form className="card stack" onSubmit={handleSubmit}>
        <div>
          <h1>{isSignUp ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
          {inviteType === 'email' && <p>Dùng đúng email được mời để vào nhóm.</p>}
          {inviteType === 'link' && <p>Có tài khoản là vào được nhóm.</p>}
        </div>
        {isSignUp && (
          <div className="form-field">
            <label htmlFor={`${id}-name`}>Tên</label>
            <input
              id={`${id}-name`}
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nguyễn Minh Anh"
              autoComplete="name"
              maxLength={80}
              autoFocus
              required
            />
          </div>
        )}
        <div className="form-field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            id={`${id}-email`}
            type="email"
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ban@example.com"
            autoComplete="email"
            autoFocus={!isSignUp}
            required
          />
        </div>
        <div className="password-row">
          <PasswordField
            label="Mật khẩu"
            hint={isSignUp ? 'Ít nhất 8 ký tự' : undefined}
            value={password}
            onChange={setPassword}
            placeholder={isSignUp ? 'Tạo mật khẩu' : 'Nhập mật khẩu'}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            minLength={isSignUp ? 8 : undefined}
            required
          />
          {/* Đứng sau ô mật khẩu để bấm Tab từ email vào thẳng ô, CSS đưa lên hàng nhãn. */}
          {!isSignUp && (
            <button type="button" className="forgot-link" onClick={() => setIsForgot(true)}>
              Quên mật khẩu?
            </button>
          )}
        </div>
        {submit.error && (
          <p className="form-error" role="alert">
            {submit.error.message}
          </p>
        )}
        <button className="button button-primary" disabled={submit.isPending}>
          {isSignUp ? 'Đăng ký' : 'Đăng nhập'}
        </button>
      </form>
      <p className="auth-switch">
        {isSignUp ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
        <button
          onClick={() => {
            setIsSignUp(!isSignUp)
            submit.reset()
          }}
        >
          {isSignUp ? 'Đăng nhập' : 'Đăng ký'}
        </button>
      </p>
      <nav className="auth-links" aria-label="Thông tin về app">
        <a href="/about">Giới thiệu</a>
        <a href="/privacy">Quyền riêng tư</a>
        <a href="/terms">Điều khoản</a>
      </nav>
    </main>
  )
}
