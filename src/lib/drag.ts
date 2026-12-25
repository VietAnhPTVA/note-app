import type { DragEvent } from 'react'
import type { DateKey, Task } from '../types'

const TASK_TYPE = 'application/x-note-task'

/** Gắn vào dòng việc để kéo được sang ngày khác. Việc đã xong thì khóa. */
export const dragTask = (task: Task) => ({
  draggable: !task.done,
  onDragStart: (event: DragEvent<HTMLElement>) => {
    event.dataTransfer.setData(TASK_TYPE, task.id)
    event.dataTransfer.effectAllowed = 'move'
  },
})

/** Gắn vào một ngày để nhận việc được thả. Trạng thái đang rê nằm ở `data-drop` cho CSS. */
export const dropOnDate = (date: DateKey, onMove: (taskId: string, date: DateKey) => void) => ({
  onDragOver: (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.types.includes(TASK_TYPE)) return
    event.preventDefault()
    event.currentTarget.dataset.drop = 'true'
  },
  onDragLeave: (event: DragEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    delete event.currentTarget.dataset.drop
  },
  onDrop: (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    delete event.currentTarget.dataset.drop
    const taskId = event.dataTransfer.getData(TASK_TYPE)
    if (taskId) onMove(taskId, date)
  },
})
