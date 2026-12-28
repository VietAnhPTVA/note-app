import { ChevronDown, Plus } from 'lucide-react'
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { MAX_EXAM_MINUTES, MAX_SHORT_LENGTH } from '../../shared/courses'
import { LEAD_MINUTES, NO_LEAD } from '../../shared/reminders'
import {
  getRepeatDays,
  MAX_NOTE_LENGTH,
  PRIORITIES,
  REPEATS,
  type Priority,
  type Repeat,
} from '../../shared/tasks'
import { useOffline } from '../hooks/useOffline'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse, toCourseOptions } from '../lib/courses'
import { findLabel, getSpaceLabels, toLabelOptions } from '../lib/labels'
import { parseQuickTask, type QuickTask } from '../lib/quick-add'
import { formatRelative, formatRelativeShort, shiftDays } from '../lib/date'
import {
  CUSTOM_LEAD,
  CUSTOM_LEAD_OPTION,
  DEFAULT_CUSTOM_LEAD,
  describeLead,
  getLeadName,
  isCustomLead,
} from '../lib/reminders'
import { alignToRepeat, isOccurrence } from '../lib/repeat'
import { EMPTY_EXAM, EMPTY_TASK, getRepeatName, PRIORITY_NAMES } from '../lib/tasks'
import type { DateKey, RepeatScope, Task, TaskDraft, TaskInput, TimeKey } from '../types'
import { CustomLeadField } from './CustomLeadField'
import { DateField } from './DateField'
import { LabelDialog } from './LabelDialog'
import { ScopeField } from './ScopeField'
import { SegmentedField } from './SegmentedField'
import { SelectField } from './SelectField'
import { StepsField } from './StepsField'
import { TimeField } from './TimeField'

const PRIORITY_OPTIONS = PRIORITIES.map((value) => ({ value, label: PRIORITY_NAMES[value] }))
const REPEAT_OPTIONS: { value: Repeat | ''; label: string }[] = [
  { value: '', label: 'Không lặp' },
  ...REPEATS.map((value) => ({ value, label: getRepeatName(value) })),
]

const LEAD_OPTIONS = [
  ...LEAD_MINUTES.map((lead) => ({ value: String(lead), label: getLeadName(lead) })),
  CUSTOM_LEAD_OPTION,
  { value: String(NO_LEAD), label: getLeadName(NO_LEAD) },
]

const KIND_OPTIONS = [
  { value: 'deadline' as const, label: 'Deadline' },
  { value: 'exam' as const, label: 'Lịch thi' },
]

export interface TaskFormHandle {
  /** Điền sẵn giờ rồi đưa con trỏ vào ô tên việc. */
  startAt: (time: TimeKey) => void
}

interface Props {
  date: DateKey
  today: DateKey
  /** Giờ điền sẵn cho việc mới. */
  time?: TimeKey
  /** Có task thì form ở chế độ sửa. */
  task?: Task
  /** Nội dung điền sẵn khi tạo việc từ nơi khác, có kèm ô chọn ngày. */
  draft?: TaskDraft
  /** Câu đã gõ sẵn cho việc mới. */
  defaultTitle?: string
  onTitleChange?: (title: string) => void
  onSubmit: (input: TaskInput, scope: RepeatScope) => void
  onCancel?: () => void
  /** Có thì thêm nút Xóa, cho nơi dòng việc không có nút này. */
  onRemove?: () => void
  /** Chỉ hiện một ô, bấm vào hoặc có chữ mới mở các lựa chọn. Cho form nằm sẵn trên trang. */
  collapsible?: boolean
  /** Mặc định chỉ có khi form có nút Hủy, là lúc vừa được mở ra. */
  autoFocus?: boolean
  ref?: Ref<TaskFormHandle>
}

export function TaskForm({
  date,
  today,
  time: initialTime = '',
  task,
  draft,
  defaultTitle = '',
  onTitleChange,
  onSubmit,
  onCancel,
  onRemove,
  collapsible = false,
  autoFocus = Boolean(onCancel),
  ref,
}: Props) {
  const initial = task ?? EMPTY_TASK
  const timeId = useId()
  const noteId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(task?.title ?? draft?.title ?? defaultTitle)
  const [time, setTime] = useState(task ? (task.time ?? '') : initialTime)
  const [leadMinutes, setLeadMinutes] = useState(initial.leadMinutes ?? null)
  const [customLead, setCustomLead] = useState(isCustomLead(leadMinutes))
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId ?? '')
  const [taskDate, setTaskDate] = useState(date)
  const [label, setLabel] = useState(initial.label ?? '')
  const [courseId, setCourseId] = useState(draft?.courseId ?? initial.courseId ?? '')
  const [exam, setExam] = useState(draft?.exam ?? initial.exam)
  const [priority, setPriority] = useState<Priority>(initial.priority)
  const [repeat, setRepeat] = useState<Repeat | ''>(initial.repeat ?? '')
  const [note, setNote] = useState(draft?.note ?? initial.note)
  const [steps, setSteps] = useState(initial.steps)
  const [scope, setScope] = useState<RepeatScope>('one')
  const [creatingLabel, setCreatingLabel] = useState(false)
  const [showDetails, setShowDetails] = useState(Boolean(note || steps.length > 0))
  // Ngày, giờ, lặp lại đọc được từ câu đang gõ.
  const [quick, setQuick] = useState<QuickTask | null>(() =>
    parseQuickTask(defaultTitle, new Date(), date),
  )
  const [keepsSentence, setKeepsSentence] = useState(false)
  const [focused, setFocused] = useState(!collapsible)
  // Ngày, giờ, lặp lại có thể đến từ câu hoặc từ ô bên dưới, cái nào sửa sau thì dùng cái đó.
  const [usesQuickDate, setUsesQuickDate] = useState(true)
  const [usesQuickTime, setUsesQuickTime] = useState(true)
  const [usesQuickRepeat, setUsesQuickRepeat] = useState(true)
  // Đổi key để ô giờ bỏ cả chữ đang gõ dở.
  const [timeKey, setTimeKey] = useState(0)

  useImperativeHandle(ref, () => ({
    startAt: (next) => {
      setTime(next)
      setUsesQuickTime(false)
      setTimeKey((key) => key + 1)
      titleRef.current?.focus()
    },
  }))

  useEffect(() => {
    if (!collapsible || !focused) return
    // Chờ hết cú bấm mới thu lại, vì thu ngay lúc mất focus thì nút định bấm bên dưới bị dời đi.
    const collapse = (event: Event) => {
      const form = formRef.current
      if (form?.contains(event.target as Node) || form?.contains(document.activeElement)) return
      setFocused(false)
    }
    document.addEventListener('click', collapse)
    document.addEventListener('keyup', collapse)
    return () => {
      document.removeEventListener('click', collapse)
      document.removeEventListener('keyup', collapse)
    }
  }, [collapsible, focused])

  const offline = useOffline()
  const workspace = useWorkspace()
  const organization = task
    ? workspace.organizations.find((item) => item.id === task.organizationId)
    : workspace.organization
  const organizationId = organization?.id ?? null
  const labels = getSpaceLabels(workspace.labels, organizationId)
  // Nhãn vừa bị xóa thì coi như chưa chọn.
  const labelId = findLabel(labels, label)?.id ?? ''
  // Môn học là của riêng từng người, việc chung của tổ chức không gắn được.
  const courses = organization ? [] : workspace.courses
  const pickedCourseId = findCourse(courses, courseId)?.id ?? ''
  // Môn chỉ hỏi ở deadline và lịch thi. Việc bất kỳ thì không, để form chung gọn.
  const isStudy = Boolean(draft?.courseId || draft?.exam || initial.courseId || initial.exam)
  // Mở từ nút thêm lịch thi hoặc deadline thì loại đã chọn rồi. Kỳ thi không gắn môn mà đổi sang
  // deadline thì thành việc thường và biến khỏi trang Học tập.
  const isKindEditable = Boolean(pickedCourseId) && !draft
  const isDeadlineDraft = Boolean(draft?.courseId) && !exam
  const assignees = organization && [
    { value: '', label: 'Chưa giao' },
    ...organization.members.map((member) => ({
      value: member.id,
      label: member.userId === workspace.user.id ? `${member.name} (bạn)` : member.name,
    })),
  ]
  const asksScope = task && isOccurrence(task)
  const parsed = keepsSentence ? null : quick
  const shownTime = (usesQuickTime && parsed?.time) || time
  const shownRepeat = (usesQuickRepeat && parsed?.repeat) || repeat
  // Sửa riêng một lần thì ngày nào cũng được, còn cả chuỗi thì phải bắt đầu đúng thứ.
  const seriesRepeat = exam || (asksScope && scope === 'one') ? null : shownRepeat || null
  const shownDate = alignToRepeat((usesQuickDate && parsed?.date) || taskDate, seriesRepeat)
  // Lặp nhiều thứ trong tuần chỉ có khi câu gõ vào hoặc việc đang sửa nói tới.
  const customRepeat = [parsed?.repeat, initial.repeat].find((item) => item && getRepeatDays(item))
  // Thêm việc mới không có sẵn Hằng tuần, chỉ có khi câu gõ vào nói tới.
  const plainOptions = REPEAT_OPTIONS.filter(
    ({ value }) => value !== 'weekly' || task || shownRepeat === 'weekly',
  )
  const repeatOptions = customRepeat
    ? [...plainOptions, { value: customRepeat, label: getRepeatName(customRepeat) }]
    : plainOptions

  const changeTitle = (next: string) => {
    setTitle(next)
    onTitleChange?.(next)
    // Sửa việc, hoặc việc có sẵn ô chọn ngày, thì tên giữ nguyên như đã gõ.
    if (task || draft) return
    const nextQuick = parseQuickTask(next, new Date(), date)
    if (nextQuick?.date !== quick?.date) setUsesQuickDate(true)
    if (nextQuick?.time !== quick?.time) {
      setUsesQuickTime(true)
      setTimeKey(timeKey + 1)
    }
    if (nextQuick?.repeat !== quick?.repeat) setUsesQuickRepeat(true)
    if (!next.trim()) setKeepsSentence(false)
    setQuick(nextQuick)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    onSubmit(
      {
        title: parsed?.title ?? trimmed,
        date: shownDate,
        time: shownTime || null,
        leadMinutes: shownTime ? leadMinutes : null,
        assigneeId: assigneeId || null,
        priority,
        label: labelId || null,
        courseId: pickedCourseId || null,
        exam: exam && { ...exam, room: exam.room.trim(), seat: exam.seat.trim() },
        note: note.trim(),
        steps: steps
          .map((step) => ({ ...step, title: step.title.trim() }))
          .filter((step) => step.title),
        repeat: exam ? null : shownRepeat || null,
      },
      scope,
    )
    if (task) return
    changeTitle('')
    setTaskDate(date)
    setTime('')
    setLeadMinutes(null)
    setCustomLead(false)
    setAssigneeId('')
    setLabel('')
    setPriority('normal')
    setRepeat('')
    setNote('')
    setSteps([])
    setShowDetails(false)
    setTimeKey(timeKey + 1)
  }

  const isNew = !task && !draft
  // Đang chọn dở thì không thu lại, để không giấu mất thứ vừa chọn.
  const isExpanded = !collapsible || focused || Boolean(title || time || labelId || creatingLabel)

  const timeField = (
    <TimeField
      key={timeKey}
      id={timeId}
      value={shownTime}
      placeholder={isNew ? 'Chọn giờ' : undefined}
      onChange={(next) => {
        setTime(next)
        setUsesQuickTime(false)
      }}
    />
  )
  // Chưa chọn thì theo mức chung. Việc nhóm theo mức chung của người được giao, ở đây không biết.
  const lead = leadMinutes ?? (organization ? undefined : (workspace.leadMinutes ?? NO_LEAD))
  const leadField = shownTime && (
    <SelectField
      label="Nhắc việc"
      value={customLead ? CUSTOM_LEAD : lead === undefined ? '' : String(lead)}
      text={lead === undefined ? 'Nhắc trước' : getLeadName(lead)}
      options={LEAD_OPTIONS}
      onChange={(next) => {
        setCustomLead(next === CUSTOM_LEAD)
        if (next !== CUSTOM_LEAD) setLeadMinutes(Number(next))
        else if (!customLead) setLeadMinutes(lead && lead > 0 ? lead : DEFAULT_CUSTOM_LEAD)
      }}
    />
  )
  const leadDetails = shownTime && leadMinutes !== null && leadMinutes !== NO_LEAD && (
    <div className="lead-details">
      {customLead && <CustomLeadField value={leadMinutes} onChange={setLeadMinutes} />}
      <p className="hint" aria-live="polite">
        {describeLead(shownDate, shownTime, leadMinutes, seriesRepeat !== null)}
      </p>
    </div>
  )
  const labelField = (
    <SelectField
      label="Nhãn"
      value={labelId}
      placeholder="Chọn nhãn"
      options={[{ value: '', label: 'Không nhãn' }, ...toLabelOptions(labels)]}
      onChange={setLabel}
      action={{ label: 'Thêm nhãn', onSelect: () => setCreatingLabel(true) }}
    />
  )
  const priorityField = (
    <SelectField label="Ưu tiên" value={priority} options={PRIORITY_OPTIONS} onChange={setPriority} />
  )
  const repeatField = (
    <SelectField
      label="Lặp lại"
      value={shownRepeat}
      options={repeatOptions}
      onChange={(next) => {
        setRepeat(next)
        setUsesQuickRepeat(false)
      }}
    />
  )
  const assigneeField = assignees && (
    <SelectField label="Giao cho" value={assigneeId} options={assignees} onChange={setAssigneeId} />
  )
  const submitButton = (
    <button className="button button-primary" disabled={offline}>
      {!task && <Plus />}
      {task ? 'Lưu' : exam ? 'Thêm lịch thi' : draft?.courseId ? 'Thêm deadline' : 'Thêm việc'}
    </button>
  )
  /** Ô đã có giá trị thì tô nền, chưa chọn thì viền nét đứt. */
  const renderPick = (isSet: boolean, field: ReactNode, wide = false) => (
    <div className={wide ? 'quick-pick wide-field' : 'quick-pick'} data-set={isSet}>
      {field}
    </div>
  )

  const day =
    shownDate === today || shownDate === shiftDays(today, 1)
      ? formatRelative(shownDate, today)
      : formatRelativeShort(shownDate, today)
  const quickFields = (
    <>
      {quick && (
        <div className="quick-summary">
          <p aria-live="polite">
            {parsed ? (
              <>
                Sẽ thêm <strong>{parsed.title}</strong>
              </>
            ) : (
              'Tên việc là cả câu bạn gõ'
            )}
          </p>
          <button
            type="button"
            className="text-button"
            onClick={() => setKeepsSentence(!keepsSentence)}
          >
            {parsed ? 'Giữ nguyên cả câu' : 'Lấy ngày giờ từ câu'}
          </button>
        </div>
      )}
      <div className="quick-picks">
        <div className="quick-group">
          {renderPick(
            true,
            <DateField
              value={shownDate}
              today={today}
              text={shownRepeat ? `Bắt đầu ${day.toLowerCase()}` : day}
              onChange={(next) => {
                setTaskDate(next)
                setUsesQuickDate(false)
              }}
            />,
          )}
          {renderPick(
            Boolean(shownTime),
            <>
              <label className="sr-only" htmlFor={timeId}>
                Giờ
              </label>
              {timeField}
            </>,
          )}
          {leadField && renderPick(leadMinutes !== null, leadField, true)}
          {leadDetails}
          {(showDetails || shownRepeat) && renderPick(Boolean(shownRepeat), repeatField, true)}
        </div>
        <div className="quick-group">
          {renderPick(Boolean(labelId), labelField)}
          {renderPick(priority !== 'normal', priorityField)}
          {assigneeField && renderPick(Boolean(assigneeId), assigneeField, true)}
        </div>
      </div>
    </>
  )

  return (
    <>
      <form
        ref={formRef}
        className="task-form"
        onSubmit={handleSubmit}
        onFocus={() => setFocused(true)}
      >
        <div className="task-form-title">
          <input
            ref={titleRef}
            className="input"
            value={title}
            onChange={(event) => changeTitle(event.target.value)}
            placeholder={
              exam
                ? 'Ví dụ: Thi cuối kỳ Giải tích'
                : task || draft
                  ? 'Ví dụ: Nộp báo cáo thực tập'
                  : 'Thêm việc, ví dụ: mai 3h chiều nộp báo cáo'
            }
            aria-label={exam ? 'Tên kỳ thi' : 'Tên việc'}
            maxLength={200}
            autoFocus={autoFocus}
            required
          />
          {collapsible && submitButton}
        </div>
        {asksScope && <ScopeField legend="Áp dụng cho" value={scope} onChange={setScope} />}
        {isNew ? (
          isExpanded && quickFields
        ) : (
          <div className="task-form-row">
            <DateField value={shownDate} today={today} onChange={setTaskDate} />
            <div className="field">
              <label htmlFor={timeId}>Giờ</label>
              {timeField}
            </div>
            {leadField && <div className="wide-field lead-field">{leadField}</div>}
            {leadDetails}
            {!exam && !(asksScope && scope === 'one') && (
              <div className="wide-field">{repeatField}</div>
            )}
            {isStudy && courses.length > 0 && (
              <div className="wide-field">
                <SelectField
                  label="Môn học"
                  value={pickedCourseId}
                  options={[
                    // Deadline bỏ môn thì thành việc thường và biến khỏi trang Học tập.
                    ...(isDeadlineDraft ? [] : [{ value: '', label: 'Chọn môn học' }]),
                    ...toCourseOptions(courses),
                  ]}
                  onChange={setCourseId}
                />
              </div>
            )}
            {!exam && labelField}
            {!exam && priorityField}
            {assigneeField && <div className="wide-field">{assigneeField}</div>}
          </div>
        )}
        {(exam || isKindEditable) && (
          <div className="task-form-row exam-row">
            {isKindEditable && (
              <SegmentedField
                label="Loại"
                value={exam ? 'exam' : 'deadline'}
                options={KIND_OPTIONS}
                onChange={(kind) => setExam(kind === 'exam' ? (exam ?? EMPTY_EXAM) : null)}
              />
            )}
            {exam && (
              <>
                <label className="exam-field">
                  Phòng
                  <input
                    className="input"
                    value={exam.room}
                    onChange={(event) => setExam({ ...exam, room: event.target.value })}
                    maxLength={MAX_SHORT_LENGTH}
                  />
                </label>
                <label className="exam-field">
                  Số báo danh
                  <input
                    className="input"
                    value={exam.seat}
                    onChange={(event) => setExam({ ...exam, seat: event.target.value })}
                    maxLength={MAX_SHORT_LENGTH}
                  />
                </label>
                <label className="exam-field">
                  Thời gian làm bài (phút)
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={MAX_EXAM_MINUTES}
                    value={exam.duration ?? ''}
                    onChange={(event) =>
                      setExam({
                        ...exam,
                        duration: Number(event.target.value) || null,
                      })
                    }
                  />
                </label>
              </>
            )}
          </div>
        )}
        {isExpanded && showDetails && (
          <div className="task-form-details">
            <div className="form-field">
              <label htmlFor={noteId}>Mô tả</label>
              <textarea
                id={noteId}
                className="input"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={MAX_NOTE_LENGTH}
              />
            </div>
            <StepsField steps={steps} onChange={setSteps} />
          </div>
        )}
        {isExpanded && offline && (
          <p className="hint" role="status">
            Đang mất mạng. Bạn lưu được khi có mạng lại.
          </p>
        )}
        {isExpanded && (
          <div className="task-form-foot">
            <button
              type="button"
              className="text-button details-toggle"
              aria-expanded={showDetails}
              onClick={() => setShowDetails(!showDetails)}
            >
              {isNew ? 'Lặp lại, mô tả, checklist' : 'Mô tả và checklist'}
              <ChevronDown />
            </button>
            <div className="form-actions">
              {onRemove && (
                <button type="button" className="button button-danger-text" onClick={onRemove}>
                  Xóa
                </button>
              )}
              {onCancel && (
                <button type="button" className="button" onClick={onCancel}>
                  Hủy
                </button>
              )}
              {!collapsible && submitButton}
            </div>
          </div>
        )}
      </form>
      {/* Nằm ngoài form của việc, vì form không được lồng nhau. */}
      {creatingLabel && (
        <LabelDialog
          organizationId={organizationId}
          onSaved={(id) => {
            setLabel(id)
            setCreatingLabel(false)
          }}
          onClose={() => setCreatingLabel(false)}
        />
      )}
    </>
  )
}
