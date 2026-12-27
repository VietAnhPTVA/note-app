import { Ellipsis, Heart, MessageSquareText, Smartphone } from 'lucide-react'
import { useInstall } from '../hooks/useInstall'
import { usePopover } from '../hooks/usePopover'
import { containsView, type CalendarPage, type MenuItem, type MenuPage } from '../lib/menu'
import type { View } from '../types'
import { AppInfo } from './AppFooter'
import { PomodoroBadge } from './PomodoroBadge'

interface Props {
  items: MenuItem[]
  current: View
  /** Trang mở ra khi bấm Lịch. */
  calendarPage: CalendarPage
  onSelect: (view: View) => void
  onFeedback: () => void
  onSupport: () => void
  onInstall: () => void
}

/** Thanh dưới của điện thoại: bốn mục hay dùng, phần còn lại nằm trong nút Menu. */
export function BottomMenu({
  items,
  current,
  calendarPage,
  onSelect,
  onFeedback,
  onSupport,
  onInstall,
}: Props) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const { available } = useInstall()
  const others = items.filter((item) => !item.primary)

  const renderPage = ({ view, label, icon: Icon }: MenuPage) => (
    <button
      key={view}
      className="menu-item"
      aria-pressed={view === current}
      onClick={() => {
        onSelect(view)
        setOpen(false)
      }}
    >
      <Icon />
      <span>{label}</span>
      {view === 'focus' && <PomodoroBadge />}
    </button>
  )

  return (
    <nav className="bottom-menu" aria-label="Menu">
      {items
        .filter((item) => item.primary)
        .map((item) => (
          <button
            key={item.label}
            aria-current={containsView(item, current) ? 'page' : undefined}
            onClick={() => onSelect('pages' in item ? calendarPage : item.view)}
          >
            <item.icon />
            {item.label}
          </button>
        ))}
      <div className="more" ref={ref}>
        <button
          aria-expanded={open}
          aria-current={others.some((item) => containsView(item, current)) ? 'page' : undefined}
          onClick={() => setOpen(!open)}
        >
          <Ellipsis />
          Menu
        </button>
        {open && (
          <div className="popover menu">
            {others.map((item) =>
              'pages' in item ? (
                <div key={item.id} role="group" aria-label={item.label}>
                  <p>{item.label}</p>
                  {item.pages.map(renderPage)}
                </div>
              ) : (
                renderPage(item)
              ),
            )}
            {available && (
              <button
                className="menu-item"
                onClick={() => {
                  setOpen(false)
                  onInstall()
                }}
              >
                <Smartphone />
                <span>Thêm app vào màn hình chính</span>
              </button>
            )}
            <button
              className="menu-item"
              onClick={() => {
                setOpen(false)
                onFeedback()
              }}
            >
              <MessageSquareText />
              <span>Góp ý</span>
            </button>
            <button
              className="menu-item"
              onClick={() => {
                setOpen(false)
                onSupport()
              }}
            >
              <Heart />
              <span>Ủng hộ tác giả</span>
            </button>
            <div className="more-info">
              <AppInfo />
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
