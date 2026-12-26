interface Props {
  count: number
  onOpen: () => void
}

/** Lời mời dọn việc ở đầu trang Ngày, hiện từ giờ dọn việc tới hết ngày. */
export function ReviewCard({ count, onOpen }: Props) {
  return (
    <section className="review-card" aria-label="Dọn việc cuối ngày">
      <div>
        <strong>Còn {count} việc chưa xong</strong>
        <p>Quyết định từng việc trước khi nghỉ.</p>
      </div>
      <button className="button" onClick={onOpen}>
        Dọn việc
      </button>
    </section>
  )
}
