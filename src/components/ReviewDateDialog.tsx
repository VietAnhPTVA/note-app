import { useState } from 'react'
import { formatRelative } from '../lib/date'
import type { DateKey } from '../types'
import { DatePanel } from './DatePanel'
import { Dialog } from './Dialog'

interface Props {
  count: number
  today: DateKey
  /** Ngày chọn sẵn. */
  initialDate: DateKey
  onMove: (date: DateKey) => void
  onClose: () => void
}

/** Chọn một ngày cho tất cả các việc đang tick. */
export function ReviewDateDialog({ count, today, initialDate, onMove, onClose }: Props) {
  const [date, setDate] = useState(initialDate)

  return (
    <Dialog
      title={`Chọn ngày khác cho ${count} việc`}
      submitLabel={`Dời sang ${formatRelative(date, today).toLowerCase()}`}
      pending={false}
      onSubmit={() => onMove(date)}
      onClose={onClose}
    >
      <DatePanel selected={date} today={today} onSelect={setDate} />
    </Dialog>
  )
}
