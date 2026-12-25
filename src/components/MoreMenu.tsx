import { Ellipsis, type LucideIcon } from 'lucide-react'
import { usePopover } from '../hooks/usePopover'
import type { View } from '../types'

interface Props {
  tabs: { view: View; label: string; icon: LucideIcon }[]
  current: View
  onSelect: (view: View) => void
}

/** Các mục không đủ chỗ trên thanh điều hướng dưới của điện thoại. Màn rộng thì ẩn. */
export function MoreMenu({ tabs, current, onSelect }: Props) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()

  return (
    <div className="more" ref={ref}>
      <button
        aria-expanded={open}
        aria-current={tabs.some((tab) => tab.view === current) ? 'page' : undefined}
        onClick={() => setOpen(!open)}
      >
        <Ellipsis />
        Thêm
      </button>
      {open && (
        <div className="popover menu">
          {tabs.map((tab) => (
            <button
              key={tab.view}
              className="menu-item"
              aria-pressed={tab.view === current}
              onClick={() => {
                onSelect(tab.view)
                setOpen(false)
              }}
            >
              <tab.icon />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
