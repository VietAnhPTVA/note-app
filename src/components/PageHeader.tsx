import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  title: string
  description?: string
  /** Đơn vị của nút lùi, tiến: "Ngày", "Tháng", "Năm". */
  unit: string
  onShift: (amount: number) => void
  /** Nút nhảy nhanh, đứng liền trước hai nút lùi, tiến. */
  children: ReactNode
}

export function PageHeader({ title, description, unit, onShift, children }: Props) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="page-nav">
        {children}
        <button className="icon-button" onClick={() => onShift(-1)} aria-label={`${unit} trước`}>
          <ChevronLeft />
        </button>
        <button className="icon-button" onClick={() => onShift(1)} aria-label={`${unit} sau`}>
          <ChevronRight />
        </button>
      </div>
    </header>
  )
}
