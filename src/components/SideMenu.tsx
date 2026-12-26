import { ChevronDown, MessageSquareText } from 'lucide-react'
import { useState } from 'react'
import { containsView, type MenuGroup, type MenuItem, type MenuPage } from '../lib/menu'
import type { View } from '../types'
import { PomodoroBadge } from './PomodoroBadge'

const OPEN_KEY = 'note.menu'
type OpenGroups = Record<MenuGroup['id'], boolean>

function readOpenGroups(): OpenGroups {
  const saved = localStorage.getItem(OPEN_KEY)
  return { calendar: true, settings: false, ...(saved ? JSON.parse(saved) : null) }
}

interface Props {
  items: MenuItem[]
  current: View
  onSelect: (view: View) => void
  onFeedback: () => void
}

/** Menu ở sidebar của màn rộng. Nhóm nào đang mở thì nhớ lại cho lần sau. */
export function SideMenu({ items, current, onSelect, onFeedback }: Props) {
  const [openGroups, setOpenGroups] = useState(readOpenGroups)

  const toggle = (id: MenuGroup['id']) => {
    const next = { ...openGroups, [id]: !openGroups[id] }
    setOpenGroups(next)
    localStorage.setItem(OPEN_KEY, JSON.stringify(next))
  }

  const renderPage = ({ view, label, icon: Icon }: MenuPage) => (
    <li key={view}>
      <button
        aria-current={view === current ? 'page' : undefined}
        onClick={() => onSelect(view)}
      >
        <Icon />
        {label}
        {view === 'focus' && <PomodoroBadge />}
      </button>
    </li>
  )

  return (
    <nav className="side-menu" aria-label="Menu">
      <ul>
        {items.map((item) => {
          if (!('pages' in item)) return renderPage(item)
          const open = openGroups[item.id]
          return (
            <li key={item.id}>
              <button
                aria-expanded={open}
                data-active={!open && containsView(item, current)}
                onClick={() => toggle(item.id)}
              >
                <item.icon />
                {item.label}
                <ChevronDown />
              </button>
              {open && <ul aria-label={item.label}>{item.pages.map(renderPage)}</ul>}
            </li>
          )
        })}
        <li>
          <button onClick={onFeedback}>
            <MessageSquareText />
            Góp ý
          </button>
        </li>
      </ul>
    </nav>
  )
}
