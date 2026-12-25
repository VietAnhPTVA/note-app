import { Plus, X } from 'lucide-react'
import { useId } from 'react'
import { MAX_SESSIONS, MAX_SHORT_LENGTH, type CourseSession } from '../../shared/courses'
import { createSession } from '../lib/courses'
import { WEEK_ORDER, weekdayName } from '../lib/date'
import { SelectField } from './SelectField'
import { TimeField } from './TimeField'

const DAY_OPTIONS = WEEK_ORDER.map((day) => ({ value: String(day), label: weekdayName(day) }))

interface Props {
  sessions: CourseSession[]
  onChange: (sessions: CourseSession[]) => void
}

/** Soạn các buổi học hằng tuần của một môn. */
export function SessionsField({ sessions, onChange }: Props) {
  const id = useId()

  return (
    <fieldset className="steps-field sessions-field">
      <legend>Buổi học hằng tuần</legend>
      <ul>
        {sessions.map((session, index) => {
          const change = (changes: Partial<CourseSession>) =>
            onChange(sessions.with(index, { ...session, ...changes }))
          return (
            <li key={session.id} role="group" aria-label={`Buổi ${index + 1}`}>
              <SelectField
                label="Thứ"
                value={String(session.day)}
                options={DAY_OPTIONS}
                onChange={(day) => change({ day: Number(day) })}
              />
              <div className="field">
                <label htmlFor={`${id}-start-${session.id}`}>Từ</label>
                <TimeField
                  id={`${id}-start-${session.id}`}
                  value={session.start}
                  onChange={(start) => change({ start })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor={`${id}-end-${session.id}`}>Đến</label>
                <TimeField
                  id={`${id}-end-${session.id}`}
                  value={session.end}
                  onChange={(end) => change({ end })}
                  required
                />
              </div>
              <input
                className="input"
                value={session.room}
                onChange={(event) => change({ room: event.target.value })}
                aria-label="Phòng học"
                placeholder="Phòng"
                maxLength={MAX_SHORT_LENGTH}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={`Bỏ buổi ${index + 1}`}
                onClick={() => onChange(sessions.toSpliced(index, 1))}
              >
                <X />
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="text-button steps-add"
        disabled={sessions.length >= MAX_SESSIONS}
        onClick={() => onChange([...sessions, createSession(((sessions.at(-1)?.day ?? 0) + 1) % 7)])}
      >
        <Plus />
        Thêm buổi
      </button>
    </fieldset>
  )
}
