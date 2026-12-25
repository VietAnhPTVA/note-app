import { useId } from 'react'
import type { RepeatScope } from '../types'

const SCOPES: { value: RepeatScope; label: string }[] = [
  { value: 'one', label: 'Chỉ lần này' },
  { value: 'following', label: 'Từ lần này trở đi' },
]

interface Props {
  legend: string
  value: RepeatScope
  onChange: (scope: RepeatScope) => void
}

/** Chọn phạm vi khi sửa hoặc xóa việc lặp lại. */
export function ScopeField({ legend, value, onChange }: Props) {
  const name = useId()

  return (
    <fieldset className="scope">
      <legend>{legend}</legend>
      {SCOPES.map((scope) => (
        <label key={scope.value}>
          <input
            type="radio"
            className="radio"
            name={name}
            checked={value === scope.value}
            onChange={() => onChange(scope.value)}
          />
          {scope.label}
        </label>
      ))}
    </fieldset>
  )
}
