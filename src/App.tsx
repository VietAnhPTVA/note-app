import { useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  CircleCheck,
  CloudOff,
  Heart,
  PenLine,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AccountView } from './components/AccountView'
import { AdminStatsView } from './components/AdminStatsView'
import { AppFooter } from './components/AppFooter'
import { BottomMenu } from './components/BottomMenu'
import { CaptureDialog, type CaptureKind } from './components/CaptureDialog'
import { DayView } from './components/DayView'
import { FeedbackDialog } from './components/FeedbackDialog'
import { GoogleCalendarView } from './components/GoogleCalendarView'
import { IdeasView } from './components/IdeasView'
import { InstallGuide } from './components/InstallGuide'
import { InstallInvite } from './components/InstallInvite'
import { LabelsView } from './components/LabelsView'
import { LegacyDataBanner } from './components/LegacyDataBanner'
import { MembersView } from './components/MembersView'
import { MonthView } from './components/MonthView'
import { OrganizationFilesView } from './components/OrganizationFilesView'
import { PomodoroView } from './components/PomodoroView'
import { PushInvite } from './components/PushInvite'
import { ReminderButtons } from './components/ReminderButtons'
import { ReminderDialog } from './components/ReminderDialog'
import { ReminderSettings } from './components/ReminderSettings'
import { ReviewView } from './components/ReviewView'
import { SearchView } from './components/SearchView'
import { SegmentedField } from './components/SegmentedField'
import { SideMenu } from './components/SideMenu'
import { StatsView } from './components/StatsView'
import { StudyView } from './components/StudyView'
import { SupportDialog } from './components/SupportDialog'
import { SwitchTaskDialog } from './components/SwitchTaskDialog'
import { VaultView } from './components/VaultView'
import { WeekView } from './components/WeekView'
import { WorkspaceMenu } from './components/WorkspaceMenu'
import { YearView } from './components/YearView'
import { useFocusSessions } from './hooks/useFocusSessions'
import { useGoogleCalendar } from './hooks/useGoogleCalendar'
import { useAdmin } from './hooks/useAdmin'
import { useCourses } from './hooks/useCourses'
import { prefetchIdeas } from './hooks/useIdeas'
import { useInstall } from './hooks/useInstall'
import { useLabels } from './hooks/useLabels'
import { useMediaQuery } from './hooks/useMediaQuery'
import { useNow } from './hooks/useNow'
import { useOffline } from './hooks/useOffline'
import { useOrganizations } from './hooks/useOrganizations'
import { usePomodoroAlarm } from './hooks/usePomodoroAlarm'
import { usePush } from './hooks/usePush'
import { useReminderAlert } from './hooks/useReminderAlert'
import { useReminderPreferences } from './hooks/useReminderPreferences'
import { useReminderSlots } from './hooks/useReminderSlots'
import { useSnoozes } from './hooks/useSnoozes'
import { useTasks } from './hooks/useTasks'
import { useVaultLock } from './hooks/useVaultLock'
import { useVisit } from './hooks/useVisit'
import { WorkspaceContext } from './hooks/useWorkspace'
import { isStorageFull } from './lib/api'
import { isOffline } from './lib/connection'
import { formatMinutes, formatRelative, toKey, toTime } from './lib/date'
import { GOOGLE_ERRORS, needsReconnect, readConnectResult } from './lib/google-calendar'
import {
  ADMIN_MENU,
  CALENDAR_PAGES,
  containsView,
  findCalendarPage,
  ORGANIZATION_MENU,
  PERSONAL_MENU,
  type CalendarPage,
} from './lib/menu'
import { readOpenedTask, readPlace, writePlace } from './lib/place'
import { getPomodoro, isFreshPhase, pomodoro } from './lib/pomodoro'
import { canInviteInstall } from './lib/install-invite'
import { getPushSupport } from './lib/push'
import { canInvitePush, getTaskToRemind } from './lib/push-invite'
import { formatRemindAt, getLead, LEAD_NAMES } from './lib/reminders'
import { getOwnTasks } from './lib/tasks'
import { DEFAULT_REVIEW_TIME } from '../shared/reminders'
import type { CurrentUser, DateKey, Task, TaskInput, TimeKey, View } from './types'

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
  const [initialPlace] = useState(readPlace)
  const [pickedView, setPickedView] = useState<View>(connectResult ? 'google' : initialPlace.view)
  const [calendarPage, setCalendarPage] = useState<CalendarPage>(
    findCalendarPage(initialPlace.view) ?? 'month',
  )
  const [organizationId, setOrganizationId] = useState(
    initialOrganizationId ?? initialPlace.organizationId,
  )
  // null nghĩa là đang theo dõi hôm nay, nên qua nửa đêm màn hình tự sang ngày mới.
  const [pickedDate, setPickedDate] = useState(initialPlace.date)
  const date = pickedDate ?? today
  const [toast, setToast] = useState<Toast | null>(null)
  /** Lần lưu lỗi gần nhất. Mỗi lần là một object mới, để lỗi sau hiện đủ lâu dù lỗi trước chưa tắt. */
  const [saveFailed, setSaveFailed] = useState<{ message: string } | null>(null)
  const onSaveError = (error?: Error) =>
    setSaveFailed({
      message: isStorageFull(error)
        ? error.message
        : 'Chưa lưu được thay đổi. Kiểm tra mạng rồi thử lại.',
    })
  /** Bọc những thao tác báo thành công hoặc đóng bảng chọn, để mất mạng thì không làm gì cả. */
  const whenOnline = (run: () => void) => (isOffline() ? onSaveError() : run())
  const [capturing, setCapturing] = useState<CaptureKind | null>(null)
  const [givingFeedback, setGivingFeedback] = useState(false)
  const [showsInstallGuide, setShowsInstallGuide] = useState(false)
  const { available: installable, install } = useInstall()
  const [installInviteDue] = useState(canInviteInstall)
  const [installInviteClosed, setInstallInviteClosed] = useState(false)
  const startInstall = () => install(() => setShowsInstallGuide(true))
  const [supporting, setSupporting] = useState(false)
  const [openCourseId, setOpenCourseId] = useState<string | null>(null)
  const [openTaskId, setOpenTaskId] = useState(readOpenedTask)
  const [openIdeaId, setOpenIdeaId] = useState<string | null>(null)
  /** Việc vừa bấm Làm ngay trong lúc phiên của việc khác chưa xong. */
  const [switchingTo, setSwitchingTo] = useState<Task | null>(null)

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
  const preferences = useReminderPreferences(onSaveError)
  const { snoozes, query: snoozesQuery, actions: snoozeActions } = useSnoozes(onSaveError)
  const push = usePush()
  const [invitesPush, setInvitesPush] = useState(canInvitePush)
  // Đã bật rồi mà tự tắt trong lần mở này thì đừng mời lại ngay.
  if (invitesPush && push.query.data) setInvitesPush(false)
  const vault = useVaultLock()
  const google = useGoogleCalendar()
  const admin = useAdmin()

  const queries = [
    organizationsQuery,
    tasksQuery,
    labelsQuery,
    coursesQuery,
    reminders.query,
    preferences.query,
    snoozesQuery,
    // Mở thẳng trang này thì phải biết quyền trước, không thì bị đưa về trang Ngày.
    ...(pickedView === 'admin' ? [admin.query] : []),
  ]
  const ready = queries.every((query) => query.data)
  const loadFailed = !ready && queries.some((query) => query.isError)

  const client = useQueryClient()
  const offline = useOffline()
  useVisit(today, offline)
  useEffect(() => {
    // Vừa có mạng lại, hoặc vừa mở app: tải mới mọi thứ đang hiện.
    if (!offline) void client.invalidateQueries({ refetchType: 'active' }, { cancelRefetch: false })
  }, [client, offline])
  useEffect(() => {
    // Trang Ý tưởng chỉ tải khi mở, nên tải trước để mất mạng cũng xem được.
    if (ready) void prefetchIdeas(client)
  }, [client, ready])
  const savedAt = new Date(tasksQuery.dataUpdatedAt)

  const ownTasks = getOwnTasks(allTasks, organizations, user.id)
  const tasks = organization
    ? allTasks.filter((task) => task.organizationId === organization.id)
    : ownTasks
  const isWide = useMediaQuery('(min-width: 64rem)')
  const menu = organization ? ORGANIZATION_MENU : admin.isAdmin ? ADMIN_MENU : PERSONAL_MENU
  const isOpenable =
    pickedView === 'search' ||
    (pickedView === 'review' && !organization) ||
    menu.some((item) => containsView(item, pickedView))
  const view = isOpenable ? pickedView : 'day'

  const openView = (next: View) => {
    setOpenCourseId(null)
    setPickedView(next)
    setCalendarPage(findCalendarPage(next) ?? calendarPage)
  }
  const pickDate = (next: DateKey) => setPickedDate(next === today ? null : next)
  const open = (nextView: View, nextDate: DateKey) => {
    pickDate(nextDate)
    openView(nextView)
  }

  const openOwnToday = () => {
    setOrganizationId(null)
    open('day', today)
  }
  const openTaskReminder = (taskId: string) => {
    openOwnToday()
    setOpenTaskId(taskId)
  }
  const openReview = () => {
    setOrganizationId(null)
    pickDate(today)
    openView('review')
  }
  const openIdeas = () => {
    setOrganizationId(null)
    openView('ideas')
  }
  const openCourse = (courseId: string) => {
    openView('study')
    setOpenCourseId(courseId)
  }
  const openFeedback = () => whenOnline(() => setGivingFeedback(true))
  const { alerts, dismiss, dismissTask } = useReminderAlert({
    slots: reminders.slots,
    tasks: ownTasks,
    preferences: preferences.value,
    snoozes,
    pushEnabled: push.query.data ?? false,
    ready,
    onOpen: openOwnToday,
    onOpenTask: openTaskReminder,
    onOpenReview: openReview,
  })

  // Trang Ngày hôm nay đã có thẻ dọn dẹp công việc, màn Dọn dẹp công việc thì đang làm việc đó rồi.
  const showsReview =
    !organization && (view === 'review' || (view === 'day' && date === today))
  const findOpenTask = (id?: string | null) => ownTasks.find((task) => task.id === id && !task.done)
  const shownAlerts = alerts.filter((alert) => {
    if (alert.kind === 'review') return !showsReview
    return !alert.taskId || findOpenTask(alert.taskId)
  })
  const remindedTask = findOpenTask(openTaskId)

  /** Đang có hộp thoại khác thì các lời mời chờ đóng xong. */
  const hasDialog = Boolean(
    remindedTask || capturing || switchingTo || givingFeedback || supporting || showsInstallGuide,
  )
  const canShowInstallInvite = installInviteDue && installable && !isWide
  // Chỉ mời ở trang Ngày. Mở lại app ở trang khác, như Google Calendar, thì đóng bảng ra thấy trang
  // đó, trông như nút Để sau đã chuyển trang.
  const showsInstallInvite =
    canShowInstallInvite &&
    !installInviteClosed &&
    ready &&
    !offline &&
    view === 'day' &&
    !hasDialog

  // Mời bật thông báo ngay khi có việc đặt giờ, vì chưa bật thì đóng app là không được nhắc.
  // Trang Nhắc việc có sẵn công tắc. Máy chưa bật được thì lời mời này cũng bảo thêm app hoặc đổi
  // trình duyệt, nên vừa mời thêm app xong thì để lần mở sau.
  const { leadMinutes } = preferences.value
  const canInvite =
    invitesPush &&
    ready &&
    !offline &&
    push.query.data === false &&
    view !== 'reminders' &&
    !hasDialog &&
    !showsInstallInvite &&
    !(canShowInstallInvite && getPushSupport() !== 'supported')
  const taskToRemind = canInvite ? getTaskToRemind(ownTasks, leadMinutes, today, toTime(now)) : null
  const inviteLead = taskToRemind && getLead(taskToRemind, leadMinutes)

  const focusSessions = useFocusSessions(user.id)

  usePomodoroAlarm({
    pushEnabled: push.query.data ?? false,
    offline,
    countDone: (day) =>
      focusSessions.filter((session) => session.date === day && session.completed).length,
    onOpen: () => openView('focus'),
    // Đang ở trang Vườn tập trung thì lá xòe đã báo rồi, thông báo nổi chỉ che mất cây.
    onFinish: (text, phase) => {
      if (view !== 'focus' || phase !== 'focus') setToast({ text })
    },
  })

  // Lần ghi đầu, và lần ngay sau khi bấm Back, chỉ sửa lại URL chứ không thêm bước mới.
  const replaceNext = useRef(true)
  const currentOrganizationId = organization?.id ?? null
  useEffect(() => {
    // Chưa tải xong thì chưa biết có đang ở tổ chức hay không, ghi sớm sẽ mất chỗ cũ.
    // Ghi đè cả kết quả kết nối Google, để tải lại trang không hiện lại thông báo cũ.
    if (!ready) return
    writePlace(
      { view, date: date === today ? null : date, organizationId: currentOrganizationId },
      replaceNext.current,
    )
    replaceNext.current = false
  }, [ready, view, date, today, currentOrganizationId])

  useEffect(() => {
    const goToPlace = () => {
      const place = readPlace()
      replaceNext.current = true
      setPickedView(place.view)
      setCalendarPage((page) => findCalendarPage(place.view) ?? page)
      setPickedDate(place.date)
      setOrganizationId(place.organizationId)
      setOpenCourseId(null)
    }
    window.addEventListener('popstate', goToPlace)
    return () => window.removeEventListener('popstate', goToPlace)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (saveFailed === null) return
    const timer = setTimeout(() => setSaveFailed(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [saveFailed])

  /** Việc không hiện ra ở `shownDate` thì báo đã thêm vào đâu. */
  const addTask = (input: TaskInput, shownDate: DateKey | null) => {
    actions.add(input)
    if (input.date === shownDate) return
    const day = formatRelative(input.date, today).toLowerCase()
    setToast({
      text: `Đã thêm “${shorten(input.title)}” vào ${[day, input.time].filter(Boolean).join(', ')}`,
      action: { label: 'Xem', run: () => open('day', input.date) },
    })
  }

  const removeTask = (task: Task) => {
    actions.remove(task)
    setToast({
      text: `Đã xóa “${shorten(task.title)}”`,
      action: undo(() => actions.restore(task)),
    })
  }

  /** Không truyền `time` thì giữ giờ cũ, null là bỏ giờ. */
  const moveTask = (taskId: string, nextDate: DateKey, time?: TimeKey | null) => {
    const task = allTasks.find((item) => item.id === taskId)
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

  const moveToToday = (targets: Task[]) => {
    actions.moveTo(targets, { date: today })
    setToast({
      text: `Đã chuyển ${targets.length === 1 ? `“${shorten(targets[0].title)}”` : `${targets.length} việc`} sang hôm nay`,
      action: undo(() => targets.forEach((task) => actions.moveTo([task], { date: task.date }))),
    })
  }

  /** Quyết định cho việc vừa được nhắc xong thì đóng bảng chọn và khung nhắc. */
  const closeReminder = (task: Task) => {
    setOpenTaskId(null)
    dismissTask(task.id)
  }
  const finishTask = (task: Task) => {
    closeReminder(task)
    actions.setDone(task, true)
    setToast({
      text: `Đã xong “${shorten(task.title)}”`,
      action: undo(() => actions.setDone(task, false)),
    })
  }
  const snoozeTask = (task: Task, at: Date) => {
    closeReminder(task)
    snoozeActions.set(task, at)
    setToast({
      text: `Sẽ nhắc lại “${shorten(task.title)}” ${formatRemindAt(at, today)}`,
      action: undo(() => snoozeActions.remove(task)),
    })
  }

  /** Danh sách việc có thể đang cuộn xuống, nên đưa về đầu trang để thấy đồng hồ. */
  const openFocus = () => {
    openView('focus')
    window.scrollTo(0, 0)
    // App trên iPhone thì .app cuộn chứ không phải cả trang.
    document.querySelector('.app')!.scrollTop = 0
  }
  const prepareFocus = (task: Task) => {
    const { taskTitle } = getPomodoro()
    const minutes = pomodoro.prepare(task)
    setSwitchingTo(null)
    openFocus()
    if (minutes > 0) {
      const target = taskTitle ? `“${shorten(taskTitle)}”` : 'hôm nay'
      setToast({ text: `Đã cộng ${formatMinutes(minutes)} cho ${target}` })
    }
  }
  /** Mở trang Vườn tập trung với việc đã chọn sẵn. Phiên đang chạy dở cho việc khác thì hỏi trước. */
  const startTask = (task: Task) => {
    const clock = getPomodoro()
    if (clock.phase !== 'focus' || isFreshPhase(clock)) prepareFocus(task)
    else if (clock.taskId === task.id) openFocus()
    else setSwitchingTo(task)
  }

  const activeSnoozes = snoozes.filter(({ remindAt }) => new Date(remindAt) > now)

  return (
    <WorkspaceContext
      value={{ user, organization, organizations, labels, courses, snoozes: activeSnoozes, leadMinutes: preferences.value.leadMinutes }}
    >
      <div className="app" data-view={view}>
        <div className="status-strip" />
        <div className="sidebar">
          <button className="brand" title="Về trang chủ" onClick={() => open('day', today)}>
            <img src="/favicon.svg" alt="" />
            BusyBamboo
          </button>
          <WorkspaceMenu onSelect={setOrganizationId} />
          <button
            className="icon-button quick-action"
            aria-label="Tìm việc cần làm"
            title="Tìm việc cần làm"
            aria-current={view === 'search' ? 'page' : undefined}
            onClick={() => openView('search')}
          >
            <Search />
          </button>
          <button
            className="icon-button quick-action"
            aria-label="Ghi nhanh"
            title="Ghi nhanh"
            onClick={() => whenOnline(() => setCapturing('task'))}
          >
            <PenLine />
          </button>
          {isWide ? (
            <>
              <SideMenu
                items={menu}
                current={view}
                onSelect={openView}
                onFeedback={openFeedback}
              />
              <button className="support-button" onClick={() => setSupporting(true)}>
                <Heart />
                Ủng hộ tác giả
              </button>
            </>
          ) : (
            <BottomMenu
              items={menu}
              current={view}
              calendarPage={calendarPage}
              onSelect={openView}
              onFeedback={openFeedback}
              onSupport={() => setSupporting(true)}
              onInstall={startInstall}
            />
          )}
        </div>

        <main>
          {ready && offline && (
            <p className="offline-note" role="status">
              <CloudOff />
              <span>
                <strong>Đang mất mạng.</strong> Dữ liệu cập nhật lúc{' '}
                {toTime(savedAt)}
                {toKey(savedAt) !== today &&
                  `, ${formatRelative(toKey(savedAt), today).toLowerCase()}`}
              </span>
            </p>
          )}

          {shownAlerts.map((alert) => (
            <div className="reminder-banner" role="alert" key={alert.tag}>
              <Bell />
              <div>
                <strong>{alert.title}</strong>
                <p>{alert.body}</p>
              </div>
              <ReminderButtons
                alert={alert}
                onDone={(taskId) => {
                  const task = findOpenTask(taskId)
                  if (task) whenOnline(() => finishTask(task))
                }}
                onSnooze={setOpenTaskId}
                onOpen={() => {
                  if (alert.kind === 'review') openReview()
                  else openOwnToday()
                  dismiss(alert.tag)
                }}
              />
              <button
                className="icon-button"
                onClick={() => dismiss(alert.tag)}
                aria-label="Đóng nhắc việc"
              >
                <X />
              </button>
            </div>
          ))}

          {needsReconnect(google.status) && view !== 'google' && (
            <div className="reminder-banner" role="alert">
              <TriangleAlert />
              <div>
                <strong>Google Calendar đã dừng đồng bộ</strong>
                <p>{GOOGLE_ERRORS[google.status.error]}</p>
              </div>
              <button className="button" onClick={() => openView('google')}>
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

          {/* Ở màn rộng, Tuần, Tháng, Năm là menu con của Lịch. */}
          {!isWide && findCalendarPage(view) && (
            <SegmentedField
              label="Xem lịch theo"
              value={calendarPage}
              options={CALENDAR_PAGES.map(({ view, label }) => ({ value: view, label }))}
              onChange={openView}
            />
          )}

          {ready && view === 'day' && (
            <DayView
              date={date}
              today={today}
              now={now}
              tasks={tasks}
              actions={actions}
              onAdd={addTask}
              onDateChange={pickDate}
              onMoveTask={moveTask}
              onMoveToToday={(targets) => whenOnline(() => moveToToday(targets))}
              onRemove={removeTask}
              onStart={organization ? undefined : startTask}
              onSaveError={onSaveError}
              onOpenCourse={openCourse}
              reviewTime={preferences.value.reviewTime}
              onOpenReview={openReview}
              onInstall={startInstall}
            />
          )}
          {ready && view === 'review' && (
            <ReviewView
              today={today}
              isEarly={toTime(now) < (preferences.value.reviewTime ?? DEFAULT_REVIEW_TIME)}
              tasks={ownTasks}
              actions={actions}
              onAdd={addTask}
              onOpenDay={(next) => open('day', next)}
            />
          )}
          {ready && view === 'week' && (
            <WeekView
              date={date}
              today={today}
              now={now}
              tasks={tasks}
              actions={actions}
              onAdd={addTask}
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
            <StatsView
              today={today}
              tasks={tasks.filter((task) => !task.exam)}
              focus={organization ? null : { sessions: focusSessions, tasks: ownTasks }}
            />
          )}
          {ready && view === 'focus' && (
            <PomodoroView
              today={today}
              tasks={ownTasks}
              sessions={focusSessions}
              push={push}
              onFinishTask={(task) => whenOnline(() => finishTask(task))}
              onNotify={(text) => setToast({ text })}
            />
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
              onAdd={() => whenOnline(() => setCapturing('idea'))}
              onOpenDay={(next) => open('day', next)}
              onNotify={(text, run) => setToast({ text, action: run && undo(run) })}
              onSaveError={onSaveError}
            />
          )}
          {ready && view === 'labels' && <LabelsView />}
          {ready && view === 'reminders' && (
            <ReminderSettings
              slots={reminders.slots}
              actions={reminders.actions}
              preferences={preferences}
              push={push}
              onInstall={startInstall}
            />
          )}
          {view === 'google' && <GoogleCalendarView google={google} connectResult={connectResult} />}
          {ready && view === 'account' && (
            <AccountView googleConnected={Boolean(google.status?.connected)} />
          )}
          {ready && view === 'admin' && <AdminStatsView today={today} />}
          {view === 'vault' && <VaultView vault={vault} />}
          {view === 'files' && organization && (
            <OrganizationFilesView key={organization.id} organization={organization} />
          )}
          {view === 'members' && organization && (
            <MembersView key={organization.id} organization={organization} />
          )}
        </main>
        <AppFooter />

        {ready && remindedTask?.time && (
          <ReminderDialog
            key={remindedTask.id}
            task={remindedTask}
            now={now}
            today={today}
            onDone={() => whenOnline(() => finishTask(remindedTask))}
            onSnooze={(at) => whenOnline(() => snoozeTask(remindedTask, at))}
            onMove={(next) =>
              whenOnline(() => {
                closeReminder(remindedTask)
                moveTask(remindedTask.id, next)
              })
            }
            onSkip={() =>
              whenOnline(() => {
                closeReminder(remindedTask)
                removeTask(remindedTask)
              })
            }
            onClose={() => setOpenTaskId(null)}
          />
        )}

        {showsInstallInvite && (
          <InstallInvite
            onInstall={startInstall}
            onClose={() => setInstallInviteClosed(true)}
          />
        )}

        {taskToRemind && inviteLead !== null && (
          <PushInvite
            task={taskToRemind}
            today={today}
            leadMinutes={inviteLead}
            push={push}
            onEnabled={() =>
              setToast({
                text: `Đã bật thông báo. Việc này sẽ được báo ${LEAD_NAMES[inviteLead].toLowerCase()}`,
              })
            }
            onClose={() => setInvitesPush(false)}
          />
        )}

        {switchingTo && (
          <SwitchTaskDialog
            task={switchingTo}
            runningTitle={getPomodoro().taskTitle}
            onSwitch={() => prepareFocus(switchingTo)}
            onClose={() => setSwitchingTo(null)}
          />
        )}

        {capturing && (
          <CaptureDialog
            initialKind={capturing}
            today={today}
            onAddTask={(input) => {
              addTask(input, view === 'day' ? date : null)
              setCapturing(null)
            }}
            onIdeaSaved={(id) => {
              setCapturing(null)
              setOpenIdeaId(id)
              setToast({
                text: 'Đã ghi ý tưởng',
                action: view === 'ideas' ? undefined : { label: 'Mở', run: openIdeas },
              })
            }}
            onClose={() => setCapturing(null)}
          />
        )}

        {givingFeedback && (
          <FeedbackDialog
            view={view}
            onSent={() => {
              setGivingFeedback(false)
              setToast({ text: 'Đã gửi góp ý. Cảm ơn bạn!' })
            }}
            onClose={() => setGivingFeedback(false)}
          />
        )}

        {showsInstallGuide && <InstallGuide onClose={() => setShowsInstallGuide(false)} />}

        {supporting && <SupportDialog onClose={() => setSupporting(false)} />}

        <div aria-live="polite">
          {saveFailed !== null && (
            <div className="toast">
              <TriangleAlert />
              <span>
                {offline
                  ? 'Đang mất mạng nên chưa sửa được. Có mạng lại thì bạn làm tiếp nhé.'
                  : saveFailed.message}
              </span>
            </div>
          )}
          {toast && saveFailed === null && (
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
