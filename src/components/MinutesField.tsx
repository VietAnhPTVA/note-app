import { Minus, Plus } from 'lucide-react'
import { useId, useState } from 'react'

interface Props {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
}

/** Ô số phút từ 1 đến `max`: gõ thẳng hoặc bấm trừ, cộng một phút. */
export function MinutesField({ label, value, max, onChange }: Props) {
  const id = useId()
  /** Chữ đang gõ, chỉ còn hiện khi số phút chưa bị đổi từ chỗ khác. */
  const [draft, setDraft] = useState<{ text: string; value: number } | null>(null)

  // Áp dụng ngay khi gõ, vì trên iPhone bấm nút Bắt đầu không làm ô này mất focus.
  const type = (text: string) => {
    const typed = Math.min(Number(text), max) || value
    setDraft({ text, value: typed })
    if (typed !== value) onChange(typed)
  }

  return (
    <div className="minutes-field">
      <label htmlFor={id}>{label}</label>
      <div>
        <button
          type="button"
          aria-label={`${label}: bớt 1 phút`}
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
        >
          <Minus />
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          aria-describedby={`${id}-unit`}
          value={draft?.value === value ? draft.text : value}
          onFocus={(event) => event.target.select()}
          onChange={(event) => type(event.target.value.replace(/\D/g, ''))}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        <span id={`${id}-unit`}>phút</span>
        <button
          type="button"
          aria-label={`${label}: thêm 1 phút`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}
