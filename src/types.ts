/** Ngày theo giờ địa phương, dạng yyyy-MM-dd. */
export type DateKey = string

/** Giờ trong ngày, dạng HH:mm. */
export type TimeKey = string

export interface Task {
  id: string
  title: string
  date: DateKey
  time: TimeKey | null
  done: boolean
}

export type TaskInput = Pick<Task, 'title' | 'date' | 'time'>

export interface ReminderSlot {
  id: string
  time: TimeKey
  /** Thứ trong tuần theo Date.getDay(): 0 là Chủ nhật, 6 là Thứ bảy. */
  days: number[]
  enabled: boolean
}

export type View = 'day' | 'month' | 'year' | 'reminders'
