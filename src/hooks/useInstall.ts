import { useSyncExternalStore } from 'react'
import { canInstall, installApp, needsInstallGuide, subscribeInstall } from '../lib/install'

/** Cách đưa app ra màn hình chính trên máy này. */
export function useInstall() {
  /** Trình duyệt cho cài bằng một lần bấm. */
  const oneTap = useSyncExternalStore(subscribeInstall, canInstall)

  return {
    oneTap,
    available: oneTap || needsInstallGuide(),
    /** Cài ngay nếu trình duyệt cho, không thì mở hướng dẫn. */
    install: (openGuide: () => void) => (oneTap ? void installApp() : openGuide()),
  }
}
