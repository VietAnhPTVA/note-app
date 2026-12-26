import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { COURSES_PATH, type CourseActions } from '../hooks/useCourses'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import { findCourse, getStudyTasks } from '../lib/courses'
import { formatRelative } from '../lib/date'
import { isOccurrence } from '../lib/repeat'
import { EMPTY_EXAM } from '../lib/tasks'
import type { Course, DateKey, Task, TaskDraft } from '../types'
import { CourseDialog } from './CourseDialog'
import { CourseItem } from './CourseItem'
import { DeleteRepeatDialog } from './DeleteRepeatDialog'
import { Dialog } from './Dialog'
import { SegmentedField } from './SegmentedField'
import { StudyAddMenu } from './StudyAddMenu'
import { StudyItem } from './StudyItem'
import { StudyNext } from './StudyNext'
import { TaskDialog } from './TaskDialog'

type Tab = 'upcoming' | 'courses'

const TABS: { value: Tab; label: string }[] = [
  { value: 'upcoming', label: 'Sắp tới' },
  { value: 'courses', label: 'Môn học' },
]

interface Props {
  today: DateKey
  now: Date
  tasks: Task[]
  actions: CourseActions
  taskActions: TaskActions
  /** Môn đang mở chi tiết. */
  openId: string | null
  onOpenChange: (id: string | null) => void
  onRemoveTask: (task: Task) => void
  onNotify: (text: string) => void
}

export function StudyView({
  today,
  now,
  tasks,
  actions,
  taskActions,
  openId,
  onOpenChange,
  onRemoveTask,
  onNotify,
}: Props) {
  const client = useQueryClient()
  const { courses } = useWorkspace()
  const [editing, setEditing] = useState<{ course?: Course } | null>(null)
  const [deleting, setDeleting] = useState<Course | null>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  // Màn hẹp chỉ hiện một phần. Bấm vào buổi học ở trang Ngày thì phải thấy môn đó.
  const [tab, setTab] = useState<Tab>(openId ? 'courses' : 'upcoming')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { pending, done } = getStudyTasks(tasks, now)
  const [next, ...rest] = pending
  // Môn đã kết thúc xuống cuối, còn lại giữ thứ tự thêm vào.
  const sorted = courses.toSorted(
    (a, b) => Number(a.endDate < today) - Number(b.endDate < today),
  )
  // Đang mở môn nào thì chọn sẵn môn đó.
  const openCourse = findCourse(courses, openId)

  const remove = useMutation({
    mutationFn: async (course: Course) => {
      await api('DELETE', `${COURSES_PATH}/${course.id}`)
      await Promise.all([
        client.invalidateQueries({ queryKey: [COURSES_PATH] }),
        // Máy chủ vừa gỡ môn này khỏi các việc của nó.
        client.invalidateQueries({ queryKey: ['/tasks'] }),
      ])
    },
    onSuccess: () => setDeleting(null),
  })

  const addExam = () =>
    setDraft({
      exam: EMPTY_EXAM,
      courseId: openCourse?.id,
      title: openCourse && `Thi ${openCourse.name}`,
    })
  // Bấm tick hay xóa thì dòng đang đứng biến mất, đưa con trỏ về chỗ còn lại.
  const focusHeading = () => headingRef.current?.focus()
  const removeTask = (task: Task) => {
    setEditingTask(null)
    if (isOccurrence(task)) return setDeletingTask(task)
    onRemoveTask(task)
    focusHeading()
  }
  const renderItem = (task: Task) => (
    <StudyItem
      key={task.id}
      task={task}
      today={today}
      actions={taskActions}
      onOpen={() => setEditingTask(task)}
    />
  )

  return (
    <div className="stack study">
      <header className="page-header">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>
            Học tập
          </h1>
          <p>Deadline, lịch thi và môn học</p>
        </div>
        <StudyAddMenu
          hasCourses={courses.length > 0}
          onAddDeadline={() => setDraft({ courseId: (openCourse ?? sorted[0]).id })}
          onAddExam={addExam}
          onAddCourse={() => setEditing({})}
        />
      </header>

      <div className="study-tabs">
        <SegmentedField label="Phần đang xem" value={tab} options={TABS} onChange={setTab} />
      </div>

      <div className="study-columns" data-tab={tab}>
        <section className="study-upcoming" aria-label="Sắp tới">
          <h2>Sắp tới</h2>
          {next ? (
            <StudyNext
              key={next.id}
              task={next}
              today={today}
              actions={taskActions}
              onOpen={() => setEditingTask(next)}
              onDone={focusHeading}
            />
          ) : (
            <div className="card study-empty empty-bamboo">
              <strong>
                {done.length > 0
                  ? 'Không còn deadline hay lịch thi nào'
                  : 'Chưa có deadline hay lịch thi'}
              </strong>
              <p>Deadline và lịch thi bạn thêm sẽ hiện ở đây, gần nhất nằm trên cùng.</p>
              <button className="button" onClick={addExam}>
                <Plus />
                Thêm lịch thi
              </button>
            </div>
          )}
          {rest.length > 0 && (
            <>
              <h2>Tiếp theo</h2>
              <ul className="card study-list">{rest.map(renderItem)}</ul>
            </>
          )}
          {done.length > 0 && (
            <>
              <h2>Đã xong</h2>
              <ul className="card study-list">{done.map(renderItem)}</ul>
            </>
          )}
        </section>

        <section className="study-courses" aria-label="Môn học">
          <h2>Môn học</h2>
          {courses.length === 0 && (
            <div className="card study-empty empty-icon">
              <BookOpen />
              <strong>Chưa có môn nào</strong>
              <p>Thêm môn để có thời khóa biểu ở trang Ngày và Tuần.</p>
              <button className="button" onClick={() => setEditing({})}>
                <Plus />
                Thêm môn học
              </button>
            </div>
          )}
          {courses.length > 0 && (
            <ul className="course-list">
              {sorted.map((course) => (
                <CourseItem
                  key={course.id}
                  course={course}
                  open={course.id === openId}
                  today={today}
                  now={now}
                  deadlineCount={
                    pending.filter((task) => task.courseId === course.id && !task.exam).length
                  }
                  actions={actions}
                  onToggle={() => onOpenChange(course.id === openId ? null : course.id)}
                  onEdit={() => setEditing({ course })}
                  onRemove={() => {
                    remove.reset()
                    setDeleting(course)
                  }}
                />
              ))}
            </ul>
          )}
        </section>
      </div>

      {editing && (
        <CourseDialog
          today={today}
          course={editing.course}
          onSaved={(id) => {
            onOpenChange(id)
            setTab('courses')
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {draft && (
        <TaskDialog
          title={draft.exam ? 'Thêm lịch thi' : 'Thêm deadline'}
          date={today}
          today={today}
          draft={draft}
          onSubmit={(input) => {
            taskActions.add(input)
            setTab('upcoming')
            setDraft(null)
            onNotify(
              `Đã thêm ${input.exam ? 'lịch thi' : 'deadline'} vào ${formatRelative(input.date, today).toLowerCase()}`,
            )
          }}
          onClose={() => setDraft(null)}
        />
      )}
      {editingTask && (
        <TaskDialog
          title={editingTask.exam ? 'Sửa lịch thi' : 'Sửa deadline'}
          date={editingTask.date}
          today={today}
          task={editingTask}
          onSubmit={(input, scope) => {
            taskActions.update(editingTask, input, scope)
            setEditingTask(null)
          }}
          onRemove={() => removeTask(editingTask)}
          onClose={() => setEditingTask(null)}
        />
      )}
      {deletingTask && (
        <DeleteRepeatDialog
          task={deletingTask}
          onDelete={(scope) => {
            if (scope === 'one') onRemoveTask(deletingTask)
            else taskActions.stopRepeat(deletingTask)
            setDeletingTask(null)
            focusHeading()
          }}
          onClose={() => setDeletingTask(null)}
        />
      )}
      {deleting && (
        <Dialog
          title={`Xóa môn “${deleting.name}”?`}
          submitLabel="Xóa môn"
          danger
          pending={remove.isPending}
          error={remove.error?.message}
          onSubmit={() => remove.mutate(deleting)}
          onClose={() => setDeleting(null)}
        >
          <p>
            Lịch học của môn sẽ mất, không hoàn tác được. Deadline và lịch thi đã thêm vẫn còn trong
            danh sách việc.
          </p>
        </Dialog>
      )}
    </div>
  )
}
