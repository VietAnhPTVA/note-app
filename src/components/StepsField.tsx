import { Plus, X } from 'lucide-react'
import { useRef } from 'react'
import { MAX_STEPS, type Step } from '../../shared/tasks'
import { createId } from '../lib/id'

interface Props {
  steps: Step[]
  onChange: (steps: Step[]) => void
  legend?: string
  addLabel?: string
  placeholder?: string
}

/** Soạn checklist con. Enter ở một dòng thì thêm dòng ngay dưới. */
export function StepsField({
  steps,
  onChange,
  legend = 'Checklist',
  addLabel = 'Thêm mục',
  placeholder = 'Ví dụ: Soạn dàn ý',
}: Props) {
  const listRef = useRef<HTMLUListElement>(null)
  const addedId = useRef<string | null>(null)

  const addAfter = (index: number) => {
    if (steps.length >= MAX_STEPS) return
    const step = { id: createId(), title: '', done: false }
    addedId.current = step.id
    onChange(steps.toSpliced(index + 1, 0, step))
  }

  return (
    <fieldset className="steps-field">
      <legend>{legend}</legend>
      <ul ref={listRef}>
        {steps.map((step, index) => (
          <li key={step.id}>
            <input
              className="input"
              value={step.title}
              ref={(input) => {
                if (input && addedId.current === step.id) {
                  addedId.current = null
                  input.focus()
                }
              }}
              onChange={(event) =>
                onChange(steps.with(index, { ...step, title: event.target.value }))
              }
              onKeyDown={(event) => {
                // Bộ gõ tiếng Việt, tiếng Nhật dùng Enter để chốt chữ.
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                event.preventDefault()
                if (step.title.trim()) addAfter(index)
              }}
              aria-label={`Mục ${index + 1}`}
              placeholder={placeholder}
              maxLength={200}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Bỏ mục ${index + 1}`}
              onClick={() => {
                onChange(steps.toSpliced(index, 1))
                listRef.current?.parentElement?.querySelector<HTMLElement>('.steps-add')?.focus()
              }}
            >
              <X />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="text-button steps-add"
        disabled={steps.length >= MAX_STEPS}
        onClick={() => addAfter(steps.length - 1)}
      >
        <Plus />
        {addLabel}
      </button>
    </fieldset>
  )
}
