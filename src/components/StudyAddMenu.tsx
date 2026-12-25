import { BookOpen, CalendarClock, GraduationCap, Plus } from 'lucide-react'
import { usePopover } from '../hooks/usePopover'

interface Props {
  hasCourses: boolean
  onAddDeadline: () => void
  onAddExam: () => void
  onAddCourse: () => void
}

/** Một nút thêm cho cả trang, bấm vào mới chọn loại. */
export function StudyAddMenu({ hasCourses, onAddDeadline, onAddExam, onAddCourse }: Props) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const options = [
    {
      label: 'Deadline',
      hint: !hasCourses && 'Cần thêm môn học trước',
      icon: CalendarClock,
      onSelect: onAddDeadline,
      disabled: !hasCourses,
    },
    { label: 'Lịch thi', icon: GraduationCap, onSelect: onAddExam },
    { label: 'Môn học', icon: BookOpen, onSelect: onAddCourse },
  ]

  return (
    <div className="study-add" ref={ref}>
      <button
        className="button button-primary"
        aria-label="Thêm vào Học tập"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Plus />
        Thêm
      </button>
      {open && (
        <div className="popover menu">
          {options.map(({ label, hint, icon: Icon, onSelect, disabled }) => (
            <button
              key={label}
              className="menu-item"
              aria-label={`Thêm ${label.toLowerCase()}`}
              disabled={disabled}
              onClick={() => {
                setOpen(false)
                onSelect()
              }}
            >
              <Icon />
              <span>
                {label}
                {hint && <small>{hint}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
