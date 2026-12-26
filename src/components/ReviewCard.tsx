interface Props {
  todayCount: number
  overdueCount: number
  /** Hôm nay còn việc của nhóm, không dọn ở đây, nên ghi rõ chỉ đếm việc cá nhân. */
  hasGroupTasks: boolean
  onOpen: () => void
}

/** Lời mời dọn dẹp công việc ở đầu trang Ngày, hiện từ giờ dọn dẹp tới hết ngày. */
export function ReviewCard({ todayCount, overdueCount, hasGroupTasks, onOpen }: Props) {
  const counts = [
    todayCount > 0 && `${todayCount} việc ${hasGroupTasks ? 'cá nhân ' : ''}hôm nay`,
    overdueCount > 0 && `${overdueCount} việc quá hạn`,
  ].filter(Boolean)

  return (
    <section className="review-card" aria-label="Dọn dẹp công việc">
      <div>
        <strong>{counts.join(' và ')} chưa xong</strong>
        <p>Để ngày mai xử lý, dời ngày hoặc xóa từng việc.</p>
      </div>
      <button className="button" onClick={onOpen}>
        Dọn dẹp công việc
      </button>
    </section>
  )
}
