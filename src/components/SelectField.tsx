import { Check, ChevronDown, Plus } from 'lucide-react'
import type { LabelColor } from '../../shared/tasks'
import { usePopover } from '../hooks/usePopover'
import { LabelDot } from './LabelDot'

interface Option<T extends string> {
  value: T
  label: string
  description?: string
  /** Chấm màu trước chữ, dùng cho nhãn việc. */
  dot?: LabelColor
}

interface Props<T extends string> {
  label: string
  value: T
  options: Option<T>[]
  /** Chữ trên nút khi chưa chọn gì (value rỗng), thay cho tên của lựa chọn rỗng. */
  placeholder?: string
  /** Chữ trên nút, thay cho tên của lựa chọn. */
  text?: string
  onChange: (value: T) => void
  /** Nút cuối menu, ví dụ tạo lựa chọn mới. */
  action?: { label: string; onSelect: () => void }
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  placeholder,
  text: ownText,
  onChange,
  action,
}: Props<T>) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const selected = options.find((option) => option.value === value)
  const text = ownText ?? ((!value && placeholder) || selected?.label)

  return (
    <div className="picker select" ref={ref}>
      <button
        type="button"
        className="input picker-trigger"
        aria-expanded={open}
        aria-label={`${label}: ${text ?? ''}`}
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">
          {selected?.dot && <LabelDot color={selected.dot} />}
          {text}
        </span>
        <ChevronDown />
      </button>
      {open && (
        <div className="popover menu" role="group" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className="menu-item"
              aria-pressed={option.value === value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
                ref.current?.querySelector('button')?.focus()
              }}
            >
              <span>
                {option.dot && <LabelDot color={option.dot} />}
                {option.label}
                {option.description && <small>{option.description}</small>}
              </span>
              {option.value === value && <Check />}
            </button>
          ))}
          {action && (
            <button
              type="button"
              className="menu-item menu-action"
              onClick={() => {
                setOpen(false)
                action.onSelect()
              }}
            >
              <Plus />
              <span>{action.label}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
