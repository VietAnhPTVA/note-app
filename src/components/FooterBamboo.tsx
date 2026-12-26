import type { CSSProperties } from 'react'
import { LEAF } from '../lib/bamboo'

/** Chiều cao một đốt. */
const STEP = 9

interface Cane {
  /** Vị trí trong bụi, tính bằng px. */
  x: number
  /** Số đốt. */
  height: number
  /** Cây đứng sau, màu nhạt hơn. */
  back?: boolean
}

/** Cây đứng sau ghi trước để vẽ dưới. */
const CANES: Cane[] = [
  { x: 24, height: 3, back: true },
  { x: 54, height: 4, back: true },
  { x: 84, height: 3, back: true },
  { x: 8, height: 2 },
  { x: 38, height: 3 },
  { x: 69, height: 4 },
  { x: 100, height: 2 },
]

/** Một khúc thân. Khúc trên nằm trong khúc dưới nên nghiêng thêm, cả cây cong đều theo gió. */
function CanePart({ cane, index, from }: { cane: Cane; index: number; from: number }) {
  const middle = Math.ceil(cane.height / 2)
  const count = from === 0 ? middle : cane.height - middle
  const width = cane.back ? 4 : 5

  return (
    <span className="cane-part" style={{ '--from': `${from === 0 ? 0 : -middle * STEP}px` } as CSSProperties}>
      <svg viewBox={`-20 ${-count * STEP} 40 ${count * STEP}`} width="40" height={count * STEP}>
        {Array.from({ length: count }, (_, step) => {
          const part = from + step
          const top = -(step + 1) * STEP
          const side = (part + index) % 2 ? 1 : -1
          return (
            <g key={part}>
              <rect x={-width / 2} y={top + 0.5} width={width} height={STEP - 1} rx="1.75" />
              {part === cane.height - 1 ? (
                <>
                  <path d={LEAF} transform={`translate(1 ${top + 1.5}) scale(0.5) rotate(-14)`} />
                  <path d={LEAF} transform={`translate(-1 ${top + 1.5}) scale(-0.44 0.44)`} />
                </>
              ) : (
                part > 0 && (
                  <path
                    d={LEAF}
                    transform={`translate(${(side * width) / 2} ${top + 1.5}) scale(${side * 0.4} 0.4)`}
                  />
                )
              )}
            </g>
          )
        })}
      </svg>
      {from === 0 && <CanePart cane={cane} index={index} from={middle} />}
    </span>
  )
}

/** Khóm tre đứng giữa vạch chân trang, đung đưa nhẹ. Chỉ để trang trí, chỉ hiện khi có sidebar. */
export function FooterBamboo() {
  return (
    <div className="footer-bamboo" aria-hidden="true">
      {CANES.map((cane, index) => (
        <span
          key={cane.x}
          className="cane"
          data-back={cane.back}
          style={
            {
              left: cane.x,
              // Gió thổi từ trái sang, mỗi cây một nhịp.
              '--sway': `${7 + (index % 3)}s`,
              '--delay': `${cane.x / 100 - 9}s`,
            } as CSSProperties
          }
        >
          <CanePart cane={cane} index={index} from={0} />
        </span>
      ))}
    </div>
  )
}
