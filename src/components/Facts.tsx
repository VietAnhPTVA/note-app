interface Props {
  /** Mục không có nội dung thì bỏ qua. */
  items: { label: string; value: string | 0 | null | undefined }[]
}

/** Vài thông tin ngắn xếp cạnh nhau, tên mục nằm trên nội dung. */
export function Facts({ items }: Props) {
  const filled = items.filter((item) => item.value)
  if (filled.length === 0) return null
  return (
    <span className="facts">
      {filled.map(({ label, value }) => (
        <span key={label}>
          <small>{label}</small> {value}
        </span>
      ))}
    </span>
  )
}
