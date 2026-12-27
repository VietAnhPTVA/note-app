import { useId } from 'react'
import { MAX_NOTE_LENGTH } from '../../shared/tasks'
import { useDayNote } from '../hooks/useDayNote'
import type { DateKey } from '../types'

interface Props {
  date: DateKey
  onSaveError: (error?: Error) => void
}

/** Ghi chú nhanh của ngày đang xem. Đặt `key={date}` để mỗi ngày một ô riêng. */
export function DayNote({ date, onSaveError }: Props) {
  const id = useId()
  const { query, offline, content, setContent, status } = useDayNote(date, onSaveError)

  return (
    <section className="card day-note">
      <div className="card-head">
        <h2>
          <label htmlFor={id}>Ghi chú nhanh</label>
        </h2>
        <p aria-live="polite">{status}</p>
      </div>
      {query.isError && !query.data ? (
        <p className="empty">
          Chưa tải được ghi chú.{' '}
          <button className="text-button" onClick={() => void query.refetch()}>
            Thử lại
          </button>
        </p>
      ) : (
        <textarea
          id={id}
          className="input"
          rows={6}
          value={content}
          // Chưa tải xong mà gõ thì sẽ đè mất ghi chú cũ.
          disabled={!query.data}
          readOnly={offline}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Ý tưởng, số điện thoại, điều cần nhớ trong ngày"
          maxLength={MAX_NOTE_LENGTH}
        />
      )}
    </section>
  )
}
