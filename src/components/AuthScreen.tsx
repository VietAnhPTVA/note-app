import { useMutation } from '@tanstack/react-query'
import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { authClient, unwrap } from '../lib/auth'

interface Props {
  invited: boolean
}

export function AuthScreen({ invited }: Props) {
  const id = useId()
  const [isSignUp, setIsSignUp] = useState(invited)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)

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

  return (
    <main className="auth">
      <p className="auth-brand">
        <img src="/favicon.svg" alt="" />
        Note
      </p>
      <form className="card stack" onSubmit={handleSubmit}>
        <div>
          <h1>{isSignUp ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
          {invited && <p>Dùng đúng email được mời để vào tổ chức.</p>}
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
        <div className="form-field">
          <label htmlFor={`${id}-password`}>Mật khẩu</label>
          <div className="password">
            <input
              id={`${id}-password`}
              type={visible ? 'text' : 'password'}
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isSignUp ? 'Tạo mật khẩu' : 'Nhập mật khẩu'}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              aria-describedby={isSignUp ? `${id}-hint` : undefined}
              minLength={isSignUp ? 8 : undefined}
              maxLength={128}
              required
            />
            <button
              type="button"
              className="icon-button"
              aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {isSignUp && (
            <p className="hint" id={`${id}-hint`}>
              Ít nhất 8 ký tự
            </p>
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
    </main>
  )
}
