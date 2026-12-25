import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { MAX_COURSE_NAME_LENGTH, MAX_SHORT_LENGTH } from '../../shared/courses'
import { COURSES_PATH } from '../hooks/useCourses'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import { createSession } from '../lib/courses'
import { shiftDays } from '../lib/date'
import { createId } from '../lib/id'
import { suggestColor } from '../lib/labels'
import type { Course, DateKey } from '../types'
import { ColorField } from './ColorField'
import { DateField } from './DateField'
import { Dialog } from './Dialog'
import { SessionsField } from './SessionsField'

/** Một học kỳ thường dài 15 tuần. */
const SEMESTER_DAYS = 15 * 7 - 1

interface Props {
  today: DateKey
  /** Có course thì là sửa. */
  course?: Course
  onSaved: (id: string) => void
  onClose: () => void
}

export function CourseDialog({ today, course, onSaved, onClose }: Props) {
  const id = useId()
  const client = useQueryClient()
  const { courses } = useWorkspace()
  // Các môn trong một học kỳ thường chung ngày, nên môn mới lấy theo môn vừa thêm.
  const latest = courses.findLast((item) => item.endDate >= today)
  const [name, setName] = useState(course?.name ?? '')
  const [code, setCode] = useState(course?.code ?? '')
  const [teacher, setTeacher] = useState(course?.teacher ?? '')
  const [color, setColor] = useState(course?.color ?? suggestColor(courses))
  const [startDate, setStartDate] = useState((course ?? latest)?.startDate ?? today)
  const [endDate, setEndDate] = useState(
    (course ?? latest)?.endDate ?? shiftDays(today, SEMESTER_DAYS),
  )
  const [sessions, setSessions] = useState(() => course?.sessions ?? [createSession()])

  const save = useMutation({
    mutationFn: async () => {
      if (startDate > endDate) throw new Error('Ngày kết thúc phải sau ngày bắt đầu')
      const wrong = sessions.findIndex((session) => session.start >= session.end)
      if (wrong >= 0) throw new Error(`Buổi ${wrong + 1}: giờ kết thúc phải sau giờ bắt đầu`)

      const input = { name, code, teacher, color, startDate, endDate, sessions }
      const courseId = course?.id ?? createId()
      if (course) await api('PATCH', `${COURSES_PATH}/${courseId}`, input)
      else await api('POST', COURSES_PATH, { ...input, id: courseId, skipped: [] })
      await client.invalidateQueries({ queryKey: [COURSES_PATH] })
      return courseId
    },
    onSuccess: onSaved,
  })

  return (
    <Dialog
      title={course ? 'Sửa môn học' : 'Thêm môn học'}
      submitLabel={course ? 'Lưu môn' : 'Thêm môn'}
      wide
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={() => name.trim() && save.mutate()}
      onClose={onClose}
    >
      <div className="course-fields">
        <div className="form-field">
          <label htmlFor={`${id}-name`}>Tên môn</label>
          <input
            id={`${id}-name`}
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ví dụ: Giải tích 1"
            maxLength={MAX_COURSE_NAME_LENGTH}
            autoFocus
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${id}-code`}>Mã môn, lớp</label>
          <input
            id={`${id}-code`}
            className="input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Không bắt buộc"
            maxLength={MAX_SHORT_LENGTH}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${id}-teacher`}>Giảng viên</label>
          <input
            id={`${id}-teacher`}
            className="input"
            value={teacher}
            onChange={(event) => setTeacher(event.target.value)}
            placeholder="Không bắt buộc"
            maxLength={MAX_SHORT_LENGTH}
          />
        </div>
        <fieldset className="form-field">
          <legend>Thời gian học</legend>
          <div className="course-dates">
            <DateField label="Ngày bắt đầu" value={startDate} today={today} onChange={setStartDate} />
            <span>đến</span>
            <DateField label="Ngày kết thúc" value={endDate} today={today} onChange={setEndDate} />
          </div>
        </fieldset>
      </div>
      <SessionsField sessions={sessions} onChange={setSessions} />
      <ColorField value={color} onChange={setColor} />
    </Dialog>
  )
}
