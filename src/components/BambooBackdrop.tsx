import { LEAF } from '../lib/bamboo'

/** Chiều cao một đốt. */
const STEP = 44

interface Cane {
  x: number
  /** Số đốt. */
  parts: number
  width: number
  /** Độ nghiêng của cả cây. */
  lean: number
}

const CANES: Cane[] = [
  { x: 62, parts: 6, width: 11, lean: -5 },
  { x: 112, parts: 9, width: 15, lean: 1 },
  { x: 160, parts: 7, width: 12, lean: 6 },
]

function Leaf({ x, y, side, scale, rotate }: Record<'x' | 'y' | 'side' | 'scale' | 'rotate', number>) {
  return (
    <path
      d={LEAF}
      transform={`translate(${x} ${y}) scale(${side * scale} ${scale}) rotate(${rotate})`}
    />
  )
}

/** Khóm tre mờ giữa màn hình điện thoại. Chỉ để trang trí, không nhận chạm. */
export function BambooBackdrop() {
  return (
    <svg className="bamboo-backdrop" viewBox="0 0 220 420" aria-hidden="true">
      {CANES.map(({ x, parts, width, lean }, index) => (
        <g key={x} transform={`translate(${x} 420) rotate(${lean})`}>
          {Array.from({ length: parts }, (_, part) => {
            const top = -(part + 1) * STEP
            const side = (part + index) % 2 ? 1 : -1
            return (
              <g key={part}>
                <rect x={-width / 2} y={top + 1.5} width={width} height={STEP - 3} rx="4" />
                {part === parts - 1 ? (
                  <>
                    <Leaf x={0} y={top + 3} side={1} scale={1.7} rotate={-24} />
                    <Leaf x={0} y={top + 3} side={-1} scale={1.7} rotate={-24} />
                    <Leaf x={2} y={top + 8} side={1} scale={1.45} rotate={16} />
                    <Leaf x={-2} y={top + 8} side={-1} scale={1.45} rotate={16} />
                  </>
                ) : (
                  part > 1 && (
                    <>
                      <Leaf x={(side * width) / 2} y={top + 3} side={side} scale={1.5} rotate={-10} />
                      <Leaf x={(side * width) / 2} y={top + 4} side={side} scale={1.15} rotate={26} />
                    </>
                  )
                )}
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}
