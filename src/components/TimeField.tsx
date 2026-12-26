import { Clock } from 'lucide-react'
import { useState } from 'react'
import { usePopover } from '../hooks/usePopover'
import { parseTime } from '../lib/date'

const range = (length: number) =>
  Array.from({ length }, (_, index) => String(index).padStart(2, '0'))

const HOURS = range(24)
const MINUTES = range(60)
const OPTION_HEIGHT = 40

interface ColumnProps {
  label: string
  options: string[]
  value: string
  onSelect: (option: string) => void
}

function TimeColumn({ label, options, value, onSelect }: ColumnProps) {
  return (
    <div
      className="time-column"
      role="group"
      aria-label={label}
      ref={(element) => {
        // Chỉ cuộn tới giờ đang chọn một lần, lúc danh sách vừa mở.
        if (element && !element.dataset.ready) {
          element.scrollTop = Math.max(0, options.indexOf(value) - 2) * OPTION_HEIGHT
          element.dataset.ready = 'true'
        }
      }}
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          aria-label={`${option} ${label.toLowerCase()}`}
          onClick={() => onSelect(option)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}

interface Props {
  id: string
  /** Dạng HH:mm, hoặc chuỗi rỗng khi chưa đặt giờ. */
  value: string
  onChange: (time: string) => void
  required?: boolean
  placeholder?: string
}

/** Ô giờ 24h: gõ tự do (830, 8h30) hoặc chọn trong danh sách. */
export function TimeField({ id, value, onChange, required, placeholder = '--:--' }: Props) {
  // Chữ đang gõ dở. null nghĩa là hiện đúng giá trị đã lưu.
  const [draft, setDraft] = useState<string | null>(null)
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const [hour = '', minute = ''] = value ? value.split(':') : []
  const invalid = Boolean(draft) && parseTime(draft ?? '') === null

  const select = (time: string) => {
    setDraft(null)
    onChange(time)
  }

  return (
    <div className="picker" ref={ref}>
      <input
        id={id}
        ref={(input) => input?.setCustomValidity(invalid ? 'Giờ chưa đúng. Ví dụ: 08:30' : '')}
        className="input"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value)
          onChange(parseTime(event.target.value) ?? '')
        }}
        onBlur={() => {
          if (!invalid) setDraft(null)
        }}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        aria-invalid={invalid}
        required={required}
      />
      <button
        type="button"
        className="icon-button"
        aria-expanded={open}
        aria-label="Chọn giờ"
        onClick={() => setOpen(!open)}
      >
        <Clock />
      </button>
      {open && (
        <div className="popover time-popover">
          <TimeColumn
            label="Giờ"
            options={HOURS}
            value={hour}
            onSelect={(next) => select(`${next}:${minute || '00'}`)}
          />
          <TimeColumn
            label="Phút"
            options={MINUTES}
            value={minute}
            onSelect={(next) => {
              select(`${hour || '08'}:${next}`)
              setOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}
