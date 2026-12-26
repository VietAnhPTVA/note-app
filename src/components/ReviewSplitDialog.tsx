import { useId, useState } from 'react'
import type { Task } from '../types'
import { Dialog } from './Dialog'

interface Props {
  task: Task
  /** Làm bước đầu ngay hôm nay, không phải ngày mai. */
  isForToday: boolean
  onSplit: (step: string) => void
  onClose: () => void
}

/** Việc bị dời nhiều lần thì ghi ra bước đầu tiên cho dễ bắt tay vào làm. */
export function ReviewSplitDialog({ task, isForToday, onSplit, onClose }: Props) {
  const stepId = useId()
  const [step, setStep] = useState('')

  return (
    <Dialog
      title={`Chia nhỏ “${task.title}”`}
      submitLabel={isForToday ? 'Thêm và làm hôm nay' : 'Thêm, ngày mai xử lý'}
      pending={false}
      onSubmit={() => step.trim() && onSplit(step.trim())}
      onClose={onClose}
    >
      <div className="form-field">
        <label htmlFor={stepId}>Bước đầu tiên, làm được trong vài phút</label>
        <input
          id={stepId}
          className="input"
          value={step}
          onChange={(event) => setStep(event.target.value)}
          placeholder="Ví dụ: Viết ba gạch đầu dòng"
          maxLength={200}
          autoFocus
          required
        />
      </div>
      <p className="hint">Bước này được thêm vào checklist của việc.</p>
    </Dialog>
  )
}
