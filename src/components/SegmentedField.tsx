import type { LucideIcon } from 'lucide-react'

interface Props<T extends string> {
  label: string
  value: T
  options: { value: T; label: string; icon?: LucideIcon }[]
  onChange: (value: T) => void
}

/** Nhóm 2 đến 5 lựa chọn ngắn, thấy hết cùng lúc. */
export function SegmentedField<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <option.icon />}
          {option.label}
        </button>
      ))}
    </div>
  )
}
