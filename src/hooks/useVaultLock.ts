import { useEffect, useState } from 'react'

export const IDLE_MINUTES = 5
const IDLE_MS = IDLE_MINUTES * 60_000
const CHECK_MS = 10_000
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel'] as const

interface Unlocked {
  key: CryptoKey
  /** Nhận ra kho nào đang mở. Kho bị tạo lại ở tab khác thì chuỗi này đổi. */
  recoveryKey: string
}

/** Giữ khóa của kho trong bộ nhớ, không ghi xuống máy. Không thao tác một lúc thì tự khóa lại. */
export function useVaultLock() {
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null)

  useEffect(() => {
    if (!unlocked) return
    let lastActive = Date.now()
    const check = () => {
      const expired = Date.now() - lastActive >= IDLE_MS
      if (expired) setUnlocked(null)
      return expired
    }
    // Máy vừa thức dậy sau khi ngủ: phải kiểm tra trước rồi mới tính là đang thao tác.
    const touch = () => {
      if (!check()) lastActive = Date.now()
    }
    const timer = setInterval(check, CHECK_MS)
    for (const name of ACTIVITY_EVENTS) document.addEventListener(name, touch)
    return () => {
      clearInterval(timer)
      for (const name of ACTIVITY_EVENTS) document.removeEventListener(name, touch)
    }
  }, [unlocked])

  return { unlocked, unlock: setUnlocked, lock: () => setUnlocked(null) }
}

export type VaultLock = ReturnType<typeof useVaultLock>
