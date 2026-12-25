import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { COURSES_PATH, type CourseActions } from '../hooks/useCourses'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import { getStudyTasks } from '../lib/courses'
import { formatRelative } from '../lib/date'
import { EMPTY_EXAM } from '../lib/tasks'
import type { Course, DateKey, Task, TaskDraft } from '../types'
import { CourseDialog } from './CourseDialog'
import { CourseItem } from './CourseItem'
import { Dialog } from './Dialog'
import { StudyTasks } from './StudyTasks'
import { TaskDialog } from './TaskDialog'

interface Props {
  today: DateKey
  now: Date
  tasks: Task[]
  actions: CourseActions
  taskActions: TaskActions
  /** Môn đang mở chi tiết. */
  openId: string | null
  onOpenChange: (id: string | null) => void
  onOpenDay: (date: DateKey) => void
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
  onOpenDay,
  onRemoveTask,
  onNotify,
}: Props) {
  const client = useQueryClient()
  const { courses } = useWorkspace()
  const [editing, setEditing] = useState<{ course?: Course } | null>(null)
  const [deleting, setDeleting] = useState<Course | null>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const { exams, deadlines } = getStudyTasks(tasks, today)
  // Môn đã kết thúc xuống cuối, còn lại giữ thứ tự thêm vào.
  const sorted = courses.toSorted(
    (a, b) => Number(a.endDate < today) - Number(b.endDate < today),
  )
  const listProps = { today, actions: taskActions, onOpenDay, onRemove: onRemoveTask }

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

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Học tập</h1>
          <p>Lịch học tự hiện ở trang Ngày và Tuần. Lịch thi và deadline được nhắc như việc.</p>
        </div>
        <button className="button button-primary" onClick={() => setEditing({})}>
          Thêm môn
        </button>
      </header>

      <div className="study-columns">
        <div className="stack">
          <StudyTasks
            {...listProps}
            title="Lịch thi"
            tasks={exams}
            emptyText="Chưa có kỳ thi nào sắp tới"
            addLabel="Thêm lịch thi"
            onAdd={() => setDraft({ exam: EMPTY_EXAM })}
          />
          <StudyTasks
            {...listProps}
            title="Deadline"
            tasks={deadlines}
            emptyText={
              courses.length > 0
                ? 'Không còn deadline nào'
                : 'Thêm môn học trước, rồi thêm deadline cho môn đó'
            }
            addLabel="Thêm deadline"
            onAdd={() =>
              courses.length > 0 ? setDraft({ courseId: sorted[0].id }) : setEditing({})
            }
          />
        </div>

        <section className="card" aria-label="Môn học">
          <div className="card-head">
            <h2>Môn học</h2>
            {courses.length > 0 && <p>{courses.length} môn</p>}
          </div>
          {courses.length === 0 && (
            <p className="empty">Chưa có môn nào. Thêm môn để có thời khóa biểu.</p>
          )}
          <ul className="idea-list">
            {sorted.map((course) => (
              <CourseItem
                key={course.id}
                course={course}
                open={course.id === openId}
                today={today}
                now={now}
                deadlineCount={
                  deadlines.filter((task) => task.courseId === course.id && !task.done).length
                }
                actions={actions}
                onToggle={() => onOpenChange(course.id === openId ? null : course.id)}
                onEdit={() => setEditing({ course })}
                onRemove={() => {
                  remove.reset()
                  setDeleting(course)
                }}
                onAddTask={(isExam) =>
                  setDraft(
                    isExam
                      ? { courseId: course.id, exam: EMPTY_EXAM, title: `Thi ${course.name}` }
                      : { courseId: course.id },
                  )
                }
              />
            ))}
          </ul>
        </section>
      </div>

      {editing && (
        <CourseDialog
          today={today}
          course={editing.course}
          onSaved={(id) => {
            onOpenChange(id)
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
            setDraft(null)
            onNotify(
              `Đã thêm ${input.exam ? 'lịch thi' : 'deadline'} vào ${formatRelative(input.date, today).toLowerCase()}`,
            )
          }}
          onClose={() => setDraft(null)}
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
