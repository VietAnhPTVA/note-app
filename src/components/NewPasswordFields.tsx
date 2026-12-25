import { useEffect, useRef } from 'react'
import { PasswordField } from './PasswordField'

interface Props {
  value: string
  confirmation: string
  onChange: (value: string) => void
  onConfirmationChange: (value: string) => void
  autoFocus?: boolean
}

/** Ô mật khẩu chính mới và ô nhập lại. Hai ô khác nhau thì trình duyệt chặn gửi form. */
export function NewPasswordFields({
  value,
  confirmation,
  onChange,
  onConfirmationChange,
  autoFocus,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const input = ref.current?.querySelector('input')
    input?.setCustomValidity(value === confirmation ? '' : 'Hai mật khẩu chưa giống nhau')
  }, [value, confirmation])

  return (
    <>
      <PasswordField
        label="Mật khẩu chính mới"
        hint="Ít nhất 12 ký tự và khác mật khẩu đăng nhập. Ghép vài từ với nhau sẽ dễ nhớ."
        value={value}
        onChange={onChange}
        autoComplete="off"
        minLength={12}
        autoFocus={autoFocus}
        required
      />
      <div ref={ref}>
        <PasswordField
          label="Nhập lại mật khẩu chính mới"
          value={confirmation}
          onChange={onConfirmationChange}
          autoComplete="off"
          required
        />
      </div>
    </>
  )
}
