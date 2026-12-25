import { useSyncExternalStore } from 'react'

/** Dùng khi hai cỡ màn hình cần hai cách bấm khác nhau. Chỉ khác về hình thì để CSS lo. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}
