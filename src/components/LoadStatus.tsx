interface Props {
  query: { isError: boolean; refetch: () => unknown }
}

/** Hiện thay cho nội dung khi dữ liệu của một màn chưa về. */
export function LoadStatus({ query }: Props) {
  if (!query.isError) return <p className="screen-message">Đang tải…</p>
  return (
    <div className="screen-message" role="alert">
      <p>Chưa tải được dữ liệu.</p>
      <button className="button" onClick={() => query.refetch()}>
        Thử lại
      </button>
    </div>
  )
}
