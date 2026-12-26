import type { CSSProperties } from 'react'

export interface Bar {
  key: string
  label: string
  /** Dòng nhỏ dưới tên kỳ. */
  detail: string
  /** Con số ghi trên cột. */
  value: string
  /** Chiều cao cột so với khung, từ 0 đến 100. */
  rate: number
}

/** Mỗi kỳ một cột, số ghi thẳng trên cột. Màn hẹp thì thành thanh ngang. */
export function BarChart({ bars }: { bars: Bar[] }) {
  return (
    <ol className="bar-chart">
      {bars.map((bar) => (
        <li key={bar.key}>
          <div className="bar-area">
            <strong>{bar.value}</strong>
            {bar.rate > 0 && (
              <span className="bar" style={{ '--rate': `${bar.rate}%` } as CSSProperties} />
            )}
          </div>
          <span>{bar.label}</span>
          <small>{bar.detail}</small>
        </li>
      ))}
    </ol>
  )
}
