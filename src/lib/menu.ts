import {
  Bell,
  Calendar,
  CalendarDays,
  CalendarRange,
  CalendarSync,
  ChartColumn,
  Columns3,
  Files,
  GraduationCap,
  Lightbulb,
  ListTodo,
  LockKeyhole,
  Settings,
  Tags,
  Timer,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { View } from '../types'

export interface MenuPage {
  view: View
  label: string
  icon: LucideIcon
  /** Nằm ngay trên thanh dưới của điện thoại, các mục khác vào nút Menu. Tối đa bốn mục. */
  primary?: boolean
}

export interface MenuGroup {
  id: 'calendar' | 'settings'
  label: string
  icon: LucideIcon
  primary?: boolean
  pages: MenuPage[]
}

export type MenuItem = MenuPage | MenuGroup

export const CALENDAR_PAGES = [
  { view: 'week' as const, label: 'Tuần', icon: Columns3 },
  { view: 'month' as const, label: 'Tháng', icon: CalendarDays },
  { view: 'year' as const, label: 'Năm', icon: CalendarRange },
]
export type CalendarPage = (typeof CALENDAR_PAGES)[number]['view']

export const findCalendarPage = (view: View) =>
  CALENDAR_PAGES.find((page) => page.view === view)?.view

const DAY: MenuPage = { view: 'day', label: 'Ngày', icon: ListTodo, primary: true }
const CALENDAR: MenuGroup = {
  id: 'calendar',
  label: 'Lịch',
  icon: Calendar,
  primary: true,
  pages: CALENDAR_PAGES,
}
const TOOLS: MenuPage[] = [
  { view: 'focus', label: 'Vườn tập trung', icon: Timer },
  { view: 'stats', label: 'Thống kê', icon: ChartColumn },
]
const SETTINGS: MenuGroup = {
  id: 'settings',
  label: 'Cài đặt',
  icon: Settings,
  pages: [
    { view: 'labels', label: 'Nhãn', icon: Tags },
    { view: 'reminders', label: 'Nhắc việc', icon: Bell },
    { view: 'google', label: 'Google Calendar', icon: CalendarSync },
    { view: 'account', label: 'Tài khoản', icon: UserRound },
  ],
}

const ADMIN: MenuPage = { view: 'admin', label: 'Thống kê người dùng', icon: UsersRound }

export const PERSONAL_MENU: MenuItem[] = [
  DAY,
  CALENDAR,
  { view: 'study', label: 'Học tập', icon: GraduationCap, primary: true },
  { view: 'ideas', label: 'Ý tưởng', icon: Lightbulb, primary: true },
  ...TOOLS,
  { view: 'vault', label: 'Kho riêng', icon: LockKeyhole },
  SETTINGS,
]
/** Chỉ ẩn hiện cho gọn, quyền xem số liệu do máy chủ kiểm tra. */
export const ADMIN_MENU: MenuItem[] = [...PERSONAL_MENU, ADMIN]
export const ORGANIZATION_MENU: MenuItem[] = [
  DAY,
  CALENDAR,
  { view: 'files', label: 'Tài liệu', icon: Files, primary: true },
  { view: 'members', label: 'Thành viên', icon: Users, primary: true },
  ...TOOLS,
  SETTINGS,
]

/** Mục này là trang đang mở, hoặc là nhóm chứa trang đang mở. */
export const containsView = (item: MenuItem, view: View) =>
  'pages' in item ? item.pages.some((page) => page.view === view) : item.view === view
