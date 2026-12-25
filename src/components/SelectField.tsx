import { Check, ChevronDown } from 'lucide-react'
import { usePopover } from '../hooks/usePopover'

interface Option<T extends string> {
  value: T
  label: string
  description?: string
}

interface Props<T extends string> {
  label: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
}

export function SelectField<T extends string>({ label, value, options, onChange }: Props<T>) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const selected = options.find((option) => option.value === value)

  return (
    <div className="picker select" ref={ref}>
      <button
        type="button"
        className="input picker-trigger"
        aria-expanded={open}
        aria-label={`${label}: ${selected?.label ?? ''}`}
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">{selected?.label}</span>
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
                {option.label}
                {option.description && <small>{option.description}</small>}
              </span>
              {option.value === value && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
