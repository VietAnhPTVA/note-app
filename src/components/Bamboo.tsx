const LEAF = 'M0 0Q9 -13 27 -10Q18 5 0 0z'

interface Props {
  /** Số đốt, mỗi việc một đốt. */
  total: number
  /** Số đốt đã mọc, tính từ gốc. */
  done: number
  /** Chiều cao tối đa, nhiều việc thì đốt ngắn lại cho vừa. */
  maxHeight: number
  /** Cây của hôm nay: to và đậm hơn. */
  today: boolean
}

/** Hai lá mầm ở gốc, tách ra hai bên thân khi cây đã có đốt. */
function Sprout({ scale, gap }: { scale: number; gap: number }) {
  return (
    <g className="bamboo-leaf">
      <path d={LEAF} transform={`translate(${gap} 0) scale(${scale})`} />
      <path d={LEAF} transform={`translate(${-gap} 0) scale(${-scale} ${scale})`} />
    </g>
  )
}

/** Một cây tre mọc từ mầm: đốt đậm là việc đã xong, đốt nhạt là việc còn lại. */
export function Bamboo({ total, done, maxHeight, today }: Props) {
  const scale = today ? 1.05 : 0.7

  if (total === 0) {
    return (
      <svg className="bamboo" viewBox="-30 -20 60 20" width="60" height="20" aria-hidden="true">
        <Sprout scale={today ? 1 : 0.55} gap={0} />
      </svg>
    )
  }

  const width = today ? 22 : 14
  const step = Math.min(today ? 21 : 17, maxHeight / total)
  const height = total * step

  return (
    <svg
      className="bamboo"
      data-today={today}
      viewBox={`-20 ${-height} 40 ${height}`}
      width="40"
      height={height}
      aria-hidden="true"
    >
      <Sprout scale={today ? 0.7 : 0.55} gap={width / 2 - 1} />
      {Array.from({ length: total }, (_, index) => {
        const isDone = index < done
        const top = -(index + 1) * step
        const side = index % 4 === 1 ? 1 : -1
        return (
          // Đổi key khi xong để đốt vừa mọc chạy lại hiệu ứng.
          <g key={`${index}-${isDone}`}>
            <rect
              className="bamboo-part"
              data-done={isDone}
              x={-width / 2}
              y={top + 1}
              width={width}
              height={Math.max(step - 2, 1.5)}
              rx={Math.min(4.5, step / 3)}
            />
            {isDone && (index % 2 === 1 || index === done - 1) && (
              <path
                className="bamboo-leaf"
                d={LEAF}
                transform={`translate(${(side * width) / 2} ${top + 2}) scale(${side * scale} ${scale})`}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}
