import { useMemo } from 'react'
import { api, ApiError } from '../lib/api'
import { fromKey, shiftDays } from '../lib/date'
import { createId } from '../lib/id'
import { expandTasks, isOccurrence, splitSeries, toRow } from '../lib/repeat'
import { EMPTY_TASK } from '../lib/tasks'
import type { DateKey, RepeatScope, Task, TaskInput } from '../types'
import { useSyncedList } from './useSyncedList'

interface Options {
  /** Nơi nhận việc mới: id tổ chức, hoặc null là việc cá nhân. */
  organizationId: string | null
  /** Ngày đang xem, để biết trải việc lặp lại ra những ngày nào. */
  date: DateKey
  today: DateKey
  onSaveError: (error?: Error) => void
}

/** Lần lặp chưa có trên máy chủ thì lưu thành dòng riêng, có rồi thì chỉ gửi phần đổi. */
async function sendChanges(task: Task, changes: Partial<Task>) {
  const patch = () => api('PATCH', `/tasks/${encodeURIComponent(task.id)}`, changes)
  if (!task.virtual) return patch()
  return api('POST', '/tasks', { ...toRow(task), ...changes }).catch((error: unknown) => {
    // Lần này vừa được lưu, bởi cú bấm ngay trước hoặc bởi người khác trong tổ chức.
    if (error instanceof ApiError && error.status === 409) return patch()
    throw error
  })
}

function applyChanges(rows: Task[], task: Task, changes: Partial<Task>) {
  return rows.some((row) => row.id === task.id)
    ? rows.map((row) => (row.id === task.id ? { ...row, ...changes } : row))
    : [...rows, { ...toRow(task), ...changes }]
}

export function useTasks({ organizationId, date, today, onSaveError }: Options) {
  const { items, query, save } = useSyncedList<Task>('/tasks', onSaveError)

  const year = fromKey(date).getFullYear()
  const tasks = useMemo(
    () =>
      expandTasks(items, [
        // Lưới tháng 1 và tháng 12 lấn sang năm bên cạnh.
        { from: `${year - 1}-12-20`, to: `${year + 1}-01-15` },
        // Một năm trước cho thống kê, hai tháng tới cho lần kế tiếp của việc hằng tháng.
        { from: shiftDays(today, -366), to: shiftDays(today, 62) },
      ]),
    [items, year, today],
  )

  const write = (targets: Task[], changes: Partial<Task>) =>
    save({
      apply: (rows) => targets.reduce((next, task) => applyChanges(next, task, changes), rows),
      send: () => Promise.all(targets.map((task) => sendChanges(task, changes))),
    })

  const create = (task: Task) =>
    save({ apply: (rows) => [...rows, task], send: () => api('POST', '/tasks', task) })

  /** Dừng chuỗi trước lần này, và chạy tiếp bằng `next` nếu có. */
  const split = (task: Task, next: Task | null) => {
    const { seriesId, seriesDate } = task
    if (!seriesId || !seriesDate) return
    save({
      apply: (rows) => splitSeries(rows, seriesId, seriesDate, next),
      send: () => api('POST', `/tasks/${seriesId}/split`, { date: seriesDate, next }),
    })
  }

  const actions = {
    /** Trả về id của việc mới. */
    add: (input: TaskInput) => {
      const id = createId()
      create({ ...EMPTY_TASK, ...input, id, organizationId })
      return id
    },
    update: (task: Task, input: TaskInput, scope: RepeatScope) => {
      if (!isOccurrence(task)) return write([task], input)
      if (scope === 'one') return write([task], { ...input, repeat: null })
      return split(task, {
        ...EMPTY_TASK,
        ...input,
        id: createId(),
        organizationId: task.organizationId,
      })
    },
    setDone: (task: Task, done: boolean) => write([task], { done }),
    setStepDone: (task: Task, stepId: string, done: boolean) => {
      const steps = task.steps.map((step) => (step.id === stepId ? { ...step, done } : step))
      if (task.virtual) return write([task], { steps })
      save({
        apply: (rows) => applyChanges(rows, task, { steps }),
        send: () =>
          api('PATCH', `/tasks/${encodeURIComponent(task.id)}/steps/${stepId}`, { done }),
      })
    },
    moveTo: (targets: Task[], to: Partial<Pick<Task, 'date' | 'time' | 'steps'>>) => write(targets, to),
    remove: (task: Task) => {
      if (isOccurrence(task)) return write([task], { cancelled: true })
      save({
        apply: (rows) => rows.filter((row) => row.id !== task.id),
        send: () => api('DELETE', `/tasks/${encodeURIComponent(task.id)}`),
      })
    },
    restore: (task: Task) =>
      isOccurrence(task) ? write([task], { cancelled: false }) : create(task),
    stopRepeat: (task: Task) => split(task, null),
  }

  return { tasks, query, actions }
}

export type TaskActions = ReturnType<typeof useTasks>['actions']
