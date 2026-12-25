import {
  Bell,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  Files,
  ListTodo,
  LockKeyhole,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { DayView } from './components/DayView'
import { LegacyDataBanner } from './components/LegacyDataBanner'
import { MembersView } from './components/MembersView'
import { MonthView } from './components/MonthView'
import { OrganizationFilesView } from './components/OrganizationFilesView'
import { ReminderSettings } from './components/ReminderSettings'
import { VaultView } from './components/VaultView'
import { WorkspaceMenu } from './components/WorkspaceMenu'
import { YearView } from './components/YearView'
import { useNow } from './hooks/useNow'
import { useOrganizations } from './hooks/useOrganizations'
import { useReminderAlert } from './hooks/useReminderAlert'
import { useReminderSlots } from './hooks/useReminderSlots'
import { useTasks } from './hooks/useTasks'
import { useVaultLock } from './hooks/useVaultLock'
import { WorkspaceContext } from './hooks/useWorkspace'
import { toKey } from './lib/date'
import { getOwnTasks } from './lib/tasks'
import type { CurrentUser, DateKey, Task, View } from './types'

interface Tab {
  view: View
  label: string
  icon: LucideIcon
}

const TABS: Tab[] = [
  { view: 'day', label: 'Ngày', icon: ListTodo },
  { view: 'month', label: 'Tháng', icon: CalendarDays },
  { view: 'year', label: 'Năm', icon: CalendarRange },
  { view: 'reminders', label: 'Nhắc việc', icon: Bell },
]
const PERSONAL_TABS: Tab[] = [...TABS, { view: 'vault', label: 'Kho riêng', icon: LockKeyhole }]
const ORGANIZATION_TABS: Tab[] = [
  ...TABS,
  { view: 'files', label: 'Tài liệu', icon: Files },
  { view: 'members', label: 'Thành viên', icon: Users },
]

const TOAST_MS = 6000

interface Props {
  user: CurrentUser
  initialOrganizationId?: string | null
}

export default function App({ user, initialOrganizationId = null }: Props) {
  const now = useNow()
  const today = toKey(now)
  const [pickedView, setPickedView] = useState<View>('day')
  const [organizationId, setOrganizationId] = useState(initialOrganizationId)
  // null nghĩa là đang theo dõi hôm nay, nên qua nửa đêm màn hình tự sang ngày mới.
  const [pickedDate, setPickedDate] = useState<DateKey | null>(null)
  const [removed, setRemoved] = useState<Task | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const onSaveError = () => setSaveFailed(true)

  const { organizations, query: organizationsQuery } = useOrganizations()
  // Tổ chức vừa bị xóa hoặc mình vừa rời đi thì tự về không gian cá nhân.
  const organization = organizations.find((item) => item.id === organizationId) ?? null
  const {
    tasks: allTasks,
    actions,
    query: tasksQuery,
  } = useTasks({ organizationId: organization?.id ?? null, onSaveError })
  const reminders = useReminderSlots(onSaveError)
  const vault = useVaultLock()

  const queries = [organizationsQuery, tasksQuery, reminders.query]
  const ready = queries.every((query) => query.data)
  const loadFailed = !ready && queries.some((query) => query.isError)

  const ownTasks = getOwnTasks(allTasks, organizations, user.id)
  const tasks = organization
    ? allTasks.filter((task) => task.organizationId === organization.id)
    : ownTasks
  const tabs = organization ? ORGANIZATION_TABS : PERSONAL_TABS
  const view = tabs.some((tab) => tab.view === pickedView) ? pickedView : 'day'

  const date = pickedDate ?? today
  const pickDate = (next: DateKey) => setPickedDate(next === today ? null : next)
  const open = (nextView: View, nextDate: DateKey) => {
    pickDate(nextDate)
    setPickedView(nextView)
  }

  const openOwnToday = () => {
    setOrganizationId(null)
    open('day', today)
  }
  const { alert, dismiss } = useReminderAlert({
    slots: reminders.slots,
    tasks: ownTasks,
    ready,
    onOpen: openOwnToday,
  })

  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [removed])

  useEffect(() => {
    if (!saveFailed) return
    const timer = setTimeout(() => setSaveFailed(false), TOAST_MS)
    return () => clearTimeout(timer)
  }, [saveFailed])

  const removeTask = (task: Task) => {
    actions.remove(task.id)
    setRemoved(task)
  }

  return (
    <WorkspaceContext value={{ user, organization, organizations }}>
      <div className="app">
        <div className="sidebar">
          <p className="brand">
            <img src="/favicon.svg" alt="" />
            Note
          </p>
          <WorkspaceMenu onSelect={setOrganizationId} />
          <nav aria-label="Chế độ xem">
            {tabs.map((tab) => (
              <button
                key={tab.view}
                aria-current={view === tab.view ? 'page' : undefined}
                onClick={() => setPickedView(tab.view)}
              >
                <tab.icon />
                {tab.label}
              </button>
            ))}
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
              tasks={tasks}
              actions={actions}
              onDateChange={pickDate}
              onRemove={removeTask}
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
          {ready && view === 'reminders' && (
            <ReminderSettings slots={reminders.slots} actions={reminders.actions} />
          )}
          {view === 'vault' && <VaultView vault={vault} />}
          {view === 'files' && organization && (
            <OrganizationFilesView key={organization.id} organization={organization} />
          )}
          {view === 'members' && organization && (
            <MembersView key={organization.id} organization={organization} />
          )}
        </main>

        <div aria-live="polite">
          {saveFailed && (
            <div className="toast">
              <TriangleAlert />
              <span>Chưa lưu được thay đổi. Kiểm tra mạng rồi thử lại.</span>
            </div>
          )}
          {removed && !saveFailed && (
            <div className="toast" key={removed.id}>
              <CircleCheck />
              <span>
                Đã xóa “
                {removed.title.length > 30 ? `${removed.title.slice(0, 30)}…` : removed.title}”
              </span>
              <button
                onClick={() => {
                  actions.restore(removed)
                  setRemoved(null)
                }}
              >
                Hoàn tác
              </button>
            </div>
          )}
        </div>
      </div>
    </WorkspaceContext>
  )
}
