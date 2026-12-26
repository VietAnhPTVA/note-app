import { usePomodoro } from '../hooks/usePomodoro'
import { formatLeft } from '../lib/pomodoro'

/** Giờ còn lại, hiện cạnh mục Vườn tập trung khi đồng hồ đang chạy. */
export function PomodoroBadge() {
  const { running, left } = usePomodoro()
  return running ? <span className="nav-badge">{formatLeft(left)}</span> : null
}
