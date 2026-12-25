import {
  Bell,
  CalendarDays,
  CalendarRange,
  ChartColumn,
  CircleCheck,
  Columns3,
  Files,
  GraduationCap,
  Lightbulb,
  ListTodo,
  LockKeyhole,
  PenLine,
  Search,
  Tags,
  Timer,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { DayView } from './components/DayView'
import { GoogleCalendarView } from './components/GoogleCalendarView'
import { IdeaDialog } from './components/IdeaDialog'
import { IdeasView } from './components/IdeasView'
import { LabelsView } from './components/LabelsView'
import { LegacyDataBanner } from './components/LegacyDataBanner'
import { MembersView } from './components/MembersView'
import { MonthView } from './components/MonthView'
import { MoreMenu } from './components/MoreMenu'
import { OrganizationFilesView } from './components/OrganizationFilesView'
import { PomodoroStatus } from './components/PomodoroStatus'
import { PomodoroView } from './components/PomodoroView'
import { ReminderSettings } from './components/ReminderSettings'
import { SearchView } from './components/SearchView'
import { StatsView } from './components/StatsView'
import { StudyView } from './components/StudyView'
import { VaultView } from './components/VaultView'
import { WeekView } from './components/WeekView'
import { WorkspaceMenu } from './components/WorkspaceMenu'
import { YearView } from './components/YearView'
import { useGoogleCalendar } from './hooks/useGoogleCalendar'
import { useCourses } from './hooks/useCourses'
import { useLabels } from './hooks/useLabels'
import { useNow } from './hooks/useNow'
import { useOrganizations } from './hooks/useOrganizations'
import { usePush } from './hooks/usePush'
import { useReminderAlert } from './hooks/useReminderAlert'
import { useReminderSlots } from './hooks/useReminderSlots'
import { useTasks } from './hooks/useTasks'
import { useVaultLock } from './hooks/useVaultLock'
import { WorkspaceContext } from './hooks/useWorkspace'
import { formatRelative, toKey } from './lib/date'
import { GOOGLE_ERRORS, needsReconnect, readConnectResult } from './lib/google-calendar'
import { getOwnTasks } from './lib/tasks'
import type { CurrentUser, DateKey, Task, TimeKey, View } from './types'

interface Tab {
  view: View
  label: string
  icon: LucideIcon
  /** Nằm ngay trên thanh dưới của điện thoại, các mục khác vào nút Thêm. */
  primary?: boolean
}

const TABS: Tab[] = [
  { view: 'day', label: 'Ngày', icon: ListTodo, primary: true },
  { view: 'week', label: 'Tuần', icon: Columns3, primary: true },
  { view: 'month', label: 'Tháng', icon: CalendarDays, primary: true },
  { view: 'year', label: 'Năm', icon: CalendarRange },
  { view: 'stats', label: 'Thống kê', icon: ChartColumn, primary: true },
  { view: 'focus', label: 'Tập trung', icon: Timer },
  { view: 'labels', label: 'Nhãn', icon: Tags },
  { view: 'reminders', label: 'Nhắc việc', icon: Bell },
]
const PERSONAL_TABS: Tab[] = [
  ...TABS,
  { view: 'study', label: 'Học tập', icon: GraduationCap },
  { view: 'ideas', label: 'Ý tưởng', icon: Lightbulb },
  { view: 'vault', label: 'Kho riêng', icon: LockKeyhole },
]
const ORGANIZATION_TABS: Tab[] = [
  ...TABS,
  { view: 'files', label: 'Tài liệu', icon: Files },
  { view: 'members', label: 'Thành viên', icon: Users },
]

const TOAST_MS = 6000

interface Toast {
  text: string
  /** Nút trong thông báo, bấm xong thì thông báo đóng. */
  action?: { label: string; run: () => void }
}

const undo = (run: () => void) => ({ label: 'Hoàn tác', run })

const shorten = (title: string) => (title.length > 30 ? `${title.slice(0, 30)}…` : title)

interface Props {
  user: CurrentUser
  initialOrganizationId?: string | null
}

export default function App({ user, initialOrganizationId = null }: Props) {
  const now = useNow()
  const today = toKey(now)
  const [connectResult] = useState(readConnectResult)
  const [pickedView, setPickedView] = useState<View>(connectResult ? 'google' : 'day')
  const [organizationId, setOrganizationId] = useState(initialOrganizationId)
  // null nghĩa là đang theo dõi hôm nay, nên qua nửa đêm màn hình tự sang ngày mới.
  const [pickedDate, setPickedDate] = useState<DateKey | null>(null)
  const date = pickedDate ?? today
  const [toast, setToast] = useState<Toast | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const onSaveError = () => setSaveFailed(true)
  const [capturing, setCapturing] = useState(false)
  const [openCourseId, setOpenCourseId] = useState<string | null>(null)
  const [openIdeaId, setOpenIdeaId] = useState<string | null>(null)

  const { organizations, query: organizationsQuery } = useOrganizations()
  // Tổ chức vừa bị xóa hoặc mình vừa rời đi thì tự về không gian cá nhân.
  const organization = organizations.find((item) => item.id === organizationId) ?? null
  const {
    tasks: allTasks,
    actions,
    query: tasksQuery,
  } = useTasks({ organizationId: organization?.id ?? null, date, today, onSaveError })
  const { labels, query: labelsQuery } = useLabels()
  const { courses, query: coursesQuery, actions: courseActions } = useCourses(onSaveError)
  const reminders = useReminderSlots(onSaveError)
  const push = usePush()
  const vault = useVaultLock()
  const google = useGoogleCalendar()

  const queries = [organizationsQuery, tasksQuery, labelsQuery, coursesQuery, reminders.query]
  const ready = queries.every((query) => query.data)
  const loadFailed = !ready && queries.some((query) => query.isError)

  const ownTasks = getOwnTasks(allTasks, organizations, user.id)
  const tasks = organization
    ? allTasks.filter((task) => task.organizationId === organization.id)
    : ownTasks
  const tabs = organization ? ORGANIZATION_TABS : PERSONAL_TABS
  const isOpenable =
    pickedView === 'search' ||
    pickedView === 'google' ||
    tabs.some((tab) => tab.view === pickedView)
  const view = isOpenable ? pickedView : 'day'

  const pickDate = (next: DateKey) => setPickedDate(next === today ? null : next)
  const open = (nextView: View, nextDate: DateKey) => {
    pickDate(nextDate)
    setPickedView(nextView)
  }

  const openOwnToday = () => {
    setOrganizationId(null)
    open('day', today)
  }
  const openIdeas = () => {
    setOrganizationId(null)
    setPickedView('ideas')
  }
  const openCourse = (courseId: string) => {
    setOpenCourseId(courseId)
    setPickedView('study')
  }
  const { alert, dismiss } = useReminderAlert({
    slots: reminders.slots,
    tasks: ownTasks,
    ready,
    onOpen: openOwnToday,
  })

  useEffect(() => {
    // Bỏ kết quả khỏi URL để tải lại trang không hiện lại thông báo cũ.
    if (connectResult) window.history.replaceState(null, '', window.location.pathname)
  }, [connectResult])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!saveFailed) return
    const timer = setTimeout(() => setSaveFailed(false), TOAST_MS)
    return () => clearTimeout(timer)
  }, [saveFailed])

  const removeTask = (task: Task) => {
    actions.remove(task)
    setToast({
      text: `Đã xóa “${shorten(task.title)}”`,
      action: undo(() => actions.restore(task)),
    })
  }

  /** Không truyền `time` thì giữ giờ cũ, null là bỏ giờ. */
  const moveTask = (taskId: string, nextDate: DateKey, time?: TimeKey | null) => {
    const task = tasks.find((item) => item.id === taskId)
    if (!task) return
    const to = { date: nextDate, time: time === undefined ? task.time : time }
    if (task.date === to.date && task.time === to.time) return
    actions.moveTo([task], to)
    const day = formatRelative(nextDate, today).toLowerCase()
    setToast({
      text: `Đã chuyển “${shorten(task.title)}” sang ${[day, to.time].filter(Boolean).join(', ')}`,
      action: undo(() => actions.moveTo([task], { date: task.date, time: task.time })),
    })
  }

  return (
    <WorkspaceContext value={{ user, organization, organizations, labels, courses }}>
      <div className="app">
        <div className="sidebar">
          <p className="brand">
            <img src="/favicon.svg" alt="" />
            Note
          </p>
          <WorkspaceMenu
            onSelect={setOrganizationId}
            onOpenGoogle={() => setPickedView('google')}
          />
          <button
            className="search-trigger"
            aria-label="Tìm việc"
            aria-current={view === 'search' ? 'page' : undefined}
            onClick={() => setPickedView('search')}
          >
            <Search />
            <span>Tìm việc</span>
          </button>
          <button
            className="search-trigger"
            aria-label="Ghi ý tưởng"
            onClick={() => setCapturing(true)}
          >
            <PenLine />
            <span>Ghi ý tưởng</span>
          </button>
          <nav aria-label="Chế độ xem">
            {tabs.map((tab) => (
              <button
                key={tab.view}
                className={tab.primary ? undefined : 'nav-secondary'}
                aria-current={view === tab.view ? 'page' : undefined}
                onClick={() => setPickedView(tab.view)}
              >
                <tab.icon />
                {tab.label}
                {tab.view === 'focus' && (
                  <PomodoroStatus
                    onOpen={() => setPickedView('focus')}
                    onFinish={(text) => setToast({ text })}
                  />
                )}
              </button>
            ))}
            <MoreMenu
              tabs={tabs.filter((tab) => !tab.primary)}
              current={view}
              onSelect={setPickedView}
            />
          </nav>
        </div>

        <main>
          {alert && (
            <div className="reminder-banner" role="alert">
              <Bell />
              <div>
                <strong>{alert.title}</strong>
                <p>{alert.body}</p>
              </div>
              <button
                className="button"
                onClick={() => {
                  openOwnToday()
                  dismiss()
                }}
              >
                Xem việc
              </button>
              <button className="icon-button" onClick={dismiss} aria-label="Đóng nhắc việc">
                <X />
              </button>
            </div>
          )}

          {needsReconnect(google.status) && view !== 'google' && (
            <div className="reminder-banner" role="alert">
              <TriangleAlert />
              <div>
                <strong>Google Calendar đã dừng đồng bộ</strong>
                <p>{GOOGLE_ERRORS[google.status.error]}</p>
              </div>
              <button className="button" onClick={() => setPickedView('google')}>
                Xem
              </button>
            </div>
          )}

          {ready && <LegacyDataBanner />}
          {loadFailed && (
            <div className="screen-message" role="alert">
              <p>Chưa tải được dữ liệu.</p>
              <button
                className="button"
                onClick={() => queries.forEach((query) => void query.refetch())}
              >
                Thử lại
              </button>
            </div>
          )}
          {!ready && !loadFailed && <p className="screen-message">Đang tải…</p>}

          {ready && view === 'day' && (
            <DayView
              date={date}
              today={today}
              now={now}
              tasks={tasks}
              actions={actions}
              onDateChange={pickDate}
              onMoveTask={moveTask}
              onRemove={removeTask}
              onSaveError={onSaveError}
              onOpenCourse={openCourse}
            />
          )}
          {ready && view === 'week' && (
            <WeekView
              date={date}
              today={today}
              now={now}
              tasks={tasks}
              actions={actions}
              onDateChange={pickDate}
              onOpenDay={(next) => open('day', next)}
              onMoveTask={moveTask}
              onRemove={removeTask}
              onOpenCourse={openCourse}
            />
          )}
          {ready && view === 'month' && (
            <MonthView
              date={date}
              today={today}
              tasks={tasks}
              onDateChange={pickDate}
              actions={actions}
              onOpenDay={(next) => open('day', next)}
              onMoveTask={moveTask}
              onRemove={removeTask}
            />
          )}
          {ready && view === 'year' && (
            <YearView
              date={date}
              today={today}
              tasks={tasks}
              onDateChange={pickDate}
              onOpenMonth={(next) => open('month', next)}
            />
          )}
          {/* Kỳ thi là sự kiện, nhiều người không tick, nên không tính vào tỷ lệ xong việc. */}
          {ready && view === 'stats' && (
            <StatsView today={today} tasks={tasks.filter((task) => !task.exam)} />
          )}
          {ready && view === 'focus' && (
            <PomodoroView today={today} tasks={ownTasks} actions={actions} />
          )}
          {ready && view === 'search' && (
            <SearchView
              today={today}
              tasks={tasks}
              actions={actions}
              onOpenDay={(next) => open('day', next)}
              onRemove={removeTask}
            />
          )}
          {ready && view === 'study' && (
            <StudyView
              today={today}
              now={now}
              tasks={ownTasks}
              actions={courseActions}
              taskActions={actions}
              openId={openCourseId}
              onOpenChange={setOpenCourseId}
              onOpenDay={(next) => open('day', next)}
              onRemoveTask={removeTask}
              onNotify={(text) => setToast({ text })}
            />
          )}
          {ready && view === 'ideas' && (
            <IdeasView
              today={today}
              tasks={ownTasks}
              taskActions={actions}
              openId={openIdeaId}
              onOpenChange={setOpenIdeaId}
              onAdd={() => setCapturing(true)}
              onOpenDay={(next) => open('day', next)}
              onNotify={(text, run) => setToast({ text, action: run && undo(run) })}
              onSaveError={onSaveError}
            />
          )}
          {ready && view === 'labels' && <LabelsView />}
          {ready && view === 'reminders' && (
            <ReminderSettings slots={reminders.slots} actions={reminders.actions} push={push} />
          )}
          {view === 'google' && <GoogleCalendarView google={google} connectResult={connectResult} />}
          {view === 'vault' && <VaultView vault={vault} />}
          {view === 'files' && organization && (
            <OrganizationFilesView key={organization.id} organization={organization} />
          )}
          {view === 'members' && organization && (
            <MembersView key={organization.id} organization={organization} />
          )}
        </main>

        {capturing && (
          <IdeaDialog
            onSaved={(id) => {
              setCapturing(false)
              setOpenIdeaId(id)
              setToast({
                text: 'Đã ghi ý tưởng',
                action: view === 'ideas' ? undefined : { label: 'Mở', run: openIdeas },
              })
            }}
            onClose={() => setCapturing(false)}
          />
        )}

        <div aria-live="polite">
          {saveFailed && (
            <div className="toast">
              <TriangleAlert />
              <span>Chưa lưu được thay đổi. Kiểm tra mạng rồi thử lại.</span>
            </div>
          )}
          {toast && !saveFailed && (
            <div className="toast" key={toast.text}>
              <CircleCheck />
              <span>{toast.text}</span>
              {toast.action && (
                <button
                  onClick={() => {
                    setToast(null)
                    toast.action?.run()
                  }}
                >
                  {toast.action.label}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </WorkspaceContext>
  )
}
