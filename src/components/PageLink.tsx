import { CopyButton } from './CopyButton'

/** Link của trang đang mở, để dán sang trình duyệt khác. Giữ cả lời mời vào nhóm trên địa chỉ. */
export function PageLink() {
  return (
    <span className="page-link">
      <span>{window.location.host}</span>
      <CopyButton value={window.location.href} label="Sao chép link" showLabel />
    </span>
  )
}
