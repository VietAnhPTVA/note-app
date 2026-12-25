import { useId } from 'react'
import { LABEL_COLORS, type LabelColor } from '../../shared/tasks'
import { COLOR_NAMES } from '../lib/labels'

interface Props {
  value: LabelColor
  onChange: (color: LabelColor) => void
}

/** Chọn một trong chín màu của nhãn, môn học. */
export function ColorField({ value, onChange }: Props) {
  const name = useId()

  return (
    <fieldset className="form-field">
      <legend>Màu</legend>
      <div className="color-options">
        {LABEL_COLORS.map((color) => (
          <label key={color} data-color={color} title={COLOR_NAMES[color]}>
            <input
              type="radio"
              name={name}
              checked={value === color}
              onChange={() => onChange(color)}
              aria-label={COLOR_NAMES[color]}
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
