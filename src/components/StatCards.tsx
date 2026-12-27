import type { LucideIcon } from 'lucide-react'

export interface Stat {
  icon: LucideIcon
  title: string
  /** Con số cỡ lớn kèm đơn vị chữ nhỏ. Thời gian thì có hai phần, như "1 giờ 10 phút". */
  amounts: { value: string; unit?: string }[]
  detail: string
  /** Có thì vẽ thanh tỷ lệ dưới con số, từ 0 đến 100. */
  share?: number
  /** Con số cần xem đầu tiên, nền xanh nhạt. */
  featured?: boolean
}

interface Props {
  id: string
  title: string
  stats: Stat[]
}

/** Một nhóm số liệu, mỗi con số một thẻ. */
export function StatCards({ id, title, stats }: Props) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul className="stat-cards">
        {stats.map(({ icon: Icon, title, amounts, detail, share, featured }) => (
          <li className="card stat-card" data-featured={featured} key={title}>
            <h3>
              <Icon />
              {title}
            </h3>
            <p>
              {amounts.map(({ value, unit }) => (
                <span key={unit ?? ''}>
                  <strong>{value}</strong> {unit}{' '}
                </span>
              ))}
            </p>
            {share !== undefined && (
              <progress className="progress" value={share} max={100} aria-hidden="true" />
            )}
            <small>{detail}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
