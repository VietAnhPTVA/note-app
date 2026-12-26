import { Calendar } from 'lucide-react'
import { usePopover } from '../hooks/usePopover'
import { formatShort } from '../lib/date'
import type { DateKey } from '../types'
import { DatePanel } from './DatePanel'

interface Props {
  label?: string
  value: DateKey
  today: DateKey
  /** Chữ trên nút, mặc định là ngày dạng 26/12/2026. */
  text?: string
  onChange: (date: DateKey) => void
}

export function DateField({ label = 'Ngày làm', value, today, text = formatShort(value), onChange }: Props) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()

  return (
    <div className="picker" ref={ref}>
      <button
        type="button"
        className="input picker-trigger"
        aria-expanded={open}
        aria-label={`${label}: ${text}`}
        onClick={() => setOpen(!open)}
      >
        {text}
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
