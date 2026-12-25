import { Calendar } from 'lucide-react'
import { usePopover } from '../hooks/usePopover'
import { formatShort } from '../lib/date'
import type { DateKey } from '../types'
import { DatePanel } from './DatePanel'

interface Props {
  value: DateKey
  today: DateKey
  onChange: (date: DateKey) => void
}

export function DateField({ value, today, onChange }: Props) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()

  return (
    <div className="picker" ref={ref}>
      <button
        type="button"
        className="input picker-trigger"
        aria-expanded={open}
        aria-label={`Ngày làm: ${formatShort(value)}`}
        onClick={() => setOpen(!open)}
      >
        {formatShort(value)}
        <Calendar />
      </button>
      {open && (
        <div className="popover date-popover">
          <DatePanel
            selected={value}
            today={today}
            onSelect={(date) => {
              onChange(date)
              setOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}
