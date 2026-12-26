import { useOffline } from '../hooks/useOffline'

interface Props {
  query: { isError: boolean; refetch: () => unknown }
  /** Tên phần cố ý không lưu trên máy, để nói rõ vì sao mất mạng thì không mở được. */
  onlineOnly?: string
}

/** Hiện thay cho nội dung khi dữ liệu của một màn chưa về. */
export function LoadStatus({ query, onlineOnly }: Props) {
  const offline = useOffline()
  if (!query.isError) return <p className="screen-message">Đang tải…</p>
  return (
    <div className="screen-message" role="alert">
      <p>
        {offline && onlineOnly
          ? `${onlineOnly} không lưu trên máy nên cần có mạng để mở.`
          : 'Chưa tải được dữ liệu.'}
      </p>
      <button className="button" onClick={() => query.refetch()}>
        Thử lại
      </button>
    </div>
  )
}
