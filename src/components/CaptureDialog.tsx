import { useState } from 'react'
import type { DateKey, TaskInput } from '../types'
import { IdeaDialog } from './IdeaDialog'
import { SegmentedField } from './SegmentedField'
import { TaskDialog } from './TaskDialog'

export type CaptureKind = 'task' | 'idea'

const KIND_OPTIONS = [
  { value: 'task' as const, label: 'Việc' },
  { value: 'idea' as const, label: 'Ý tưởng' },
]

interface Props {
  initialKind: CaptureKind
  today: DateKey
  onAddTask: (input: TaskInput) => void
  onIdeaSaved: (id: string) => void
  onClose: () => void
}

/** Ghi nhanh từ mọi trang. Đổi giữa việc và ý tưởng thì giữ lại câu đang gõ. */
export function CaptureDialog({ initialKind, today, onAddTask, onIdeaSaved, onClose }: Props) {
  const [kind, setKind] = useState(initialKind)
  const [text, setText] = useState('')
  const shared = {
    title: 'Ghi nhanh',
    header: (
      <SegmentedField label="Ghi thành" value={kind} options={KIND_OPTIONS} onChange={setKind} />
    ),
    defaultTitle: text,
    onTitleChange: setText,
    onClose,
  }

  return kind === 'task' ? (
    <TaskDialog {...shared} date={today} today={today} onSubmit={onAddTask} />
  ) : (
    <IdeaDialog {...shared} onSaved={onIdeaSaved} />
  )
}
