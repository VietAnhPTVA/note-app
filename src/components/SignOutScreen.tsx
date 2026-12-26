import { useEffect, useState } from 'react'
import { finishSignOut } from '../lib/sign-out'

/** Lần trước đăng xuất lúc mất mạng: báo nốt cho máy chủ rồi mới cho vào app. */
export function SignOutScreen() {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const finish = () => {
      setFailed(false)
      finishSignOut().then(
        () => window.location.reload(),
        () => setFailed(true),
      )
    }
    finish()
    window.addEventListener('online', finish)
    return () => window.removeEventListener('online', finish)
  }, [])

  if (!failed) return <p className="screen-message">Đang đăng xuất…</p>
  return (
    <div className="screen-message" role="alert">
      <p>Đã xóa dữ liệu trên máy này. Cần có mạng để đăng xuất hẳn hoặc đăng nhập lại.</p>
      <button className="button" onClick={() => window.location.reload()}>
        Thử lại
      </button>
    </div>
  )
}
