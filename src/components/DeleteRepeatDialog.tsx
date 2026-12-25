import { useState } from 'react'
import type { RepeatScope, Task } from '../types'
import { Dialog } from './Dialog'
import { ScopeField } from './ScopeField'

interface Props {
  task: Task
  onDelete: (scope: RepeatScope) => void
  onClose: () => void
}

export function DeleteRepeatDialog({ task, onDelete, onClose }: Props) {
  const [scope, setScope] = useState<RepeatScope>('one')

  return (
    <Dialog
      title="Xóa việc lặp lại"
      submitLabel="Xóa"
      danger
      pending={false}
      onSubmit={() => onDelete(scope)}
      onClose={onClose}
    >
      <ScopeField legend={`Xóa “${task.title}”`} value={scope} onChange={setScope} />
      <p className="hint">Những lần đã xong vẫn được giữ lại.</p>
    </Dialog>
  )
}
