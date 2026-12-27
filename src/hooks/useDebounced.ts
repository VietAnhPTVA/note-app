import { useEffect, useState } from 'react'

/** Giá trị sau khi đã ngừng thay đổi một lúc, để không hỏi máy chủ theo từng phím. */
export function useDebounced<T>(value: T, delayMs = 300) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return settled
}
