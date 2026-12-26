import type { CSSProperties } from 'react'
import { LEAF } from '../lib/bamboo'

/** Mỗi đốt là bấy nhiêu phút. */
export const MINUTES_PER_PART = 5

/** Phút lẻ cũng thành một đốt, nên phiên ngắn vẫn có cây. */
const countParts = (minutes: number) => Math.ceil(minutes / MINUTES_PER_PART)

/** Khe giữa hai đốt, hẹp lại khi phiên dài làm đốt ngắn đi. */
const getGap = (step: number) => Math.min(2, step / 4)

/** Lá bay ra lúc xong phiên: điểm rơi so với ngọn cây và góc xoay. */
const FLYING_LEAVES = [
  [-92, -34, -200],
  [-64, -72, 160],
  [-36, -46, -120],
  [-14, -88, 220],
  [18, -78, -180],
  [40, -50, 140],
  [70, -68, -220],
  [96, -30, 180],
]

interface GrownTree {
  id: string
  title: string
  minutes: number
}

interface Props {
  /** Số phút của phiên. */
  minutes: number
  /** Phần đã mọc, từ 0 đến 1. Null là giờ nghỉ mà chưa trồng cây nào, chỉ có mầm. */
  progress: number | null
  running: boolean
  /** Id của phiên vừa xong, có thì lá xòe trên ngọn. */
  plantedId: string | null
  /** Vừa xong, chưa bắt đầu nghỉ. */
  celebrating: boolean
  /** Cây của các phiên đã xong, cũ trước mới sau. */
  grown: GrownTree[]
  large: boolean
}

interface LeafProps {
  x: number
  y: number
  side: number
  scale: number
  rotate?: number
}

const Leaf = ({ x, y, side, scale, rotate = 0 }: LeafProps) => (
  <path
    className="bamboo-leaf"
    d={LEAF}
    transform={`translate(${x} ${y}) scale(${side * scale} ${scale}) rotate(${rotate})`}
  />
)

/** Cây nhỏ của một phiên đã xong, xếp lần lượt sang hai bên cây chính. */
function SmallTree({ tree, index, large }: { tree: GrownTree; index: number; large: boolean }) {
  const side = index % 2 ? 1 : -1
  const [first, spacing] = large ? [100, 58] : [76, 46]
  const x = side * (first + Math.floor(index / 2) * spacing)
  const count = countParts(tree.minutes)
  const step = Math.min(12, 96 / count)
  const gap = getGap(step)
  const top = -count * step

  return (
    <g transform={`translate(${x} -8) scale(${large ? 1.35 : 1})`}>
      <title>{`${tree.title}, ${tree.minutes} phút`}</title>
      {Array.from({ length: count }, (_, part) => (
        <rect
          key={part}
          className="focus-tree-small"
          x="-5"
          y={-(part + 1) * step + gap / 2}
          width="10"
          height={step - gap}
          rx={Math.min(3, step / 3)}
        />
      ))}
      <Leaf x={side * 5} y={top * 0.45} side={side} scale={0.45} />
      <Leaf x={0} y={top + 2} side={1} scale={0.5} rotate={-14} />
      <Leaf x={0} y={top + 2} side={-1} scale={0.45} />
    </g>
  )
}

/** Cây tre mọc theo đồng hồ, cứ năm phút một đốt. Đốt nhạt là thời gian còn lại. */
export function FocusTree({
  minutes,
  progress,
  running,
  plantedId,
  celebrating,
  grown,
  large,
}: Props) {
  const count = countParts(minutes)
  const step = large ? Math.min(40, 232 / count) : Math.min(28, 170 / count)
  const width = large ? 32 : 24
  const scale = large ? 1.3 : 1
  const height = step - getGap(step)
  const radius = Math.min(6, step / 3)
  const top = -count * step + 3
  const elapsed = (progress ?? 0) * minutes
  // Lá mọc cách một đốt, đốt ngắn thì thưa hơn để không chồng lên nhau.
  const leafEvery = Math.max(2, Math.ceil(34 / step))

  return (
    <svg className="focus-tree" data-running={running} aria-hidden="true">
      {grown.map((tree, index) => (
        <SmallTree key={tree.id} tree={tree} index={index} large={large} />
      ))}
      <g className="focus-tree-main">
        <Leaf x={width / 2 - 1} y={0} side={1} scale={0.75 * scale} />
        <Leaf x={1 - width / 2} y={0} side={-1} scale={0.75 * scale} />
        {progress !== null &&
          Array.from({ length: count }, (_, part) => {
            const bottom = -part * step - 1
            const start = part * MINUTES_PER_PART
            // Đốt cuối có thể ít hơn năm phút, đầy đúng lúc hết phiên.
            const length = Math.min(MINUTES_PER_PART, minutes - start)
            const rate = Math.min(1, Math.max(0, (elapsed - start) / length))
            const filled = rate * height
            const side = Math.floor(part / leafEvery) % 2 ? -1 : 1
            const shape = { x: -width / 2, width, rx: radius }
            return (
              <g key={part}>
                <rect className="bamboo-part" {...shape} y={bottom - height} height={height} />
                <rect className="focus-tree-part" {...shape} y={bottom - filled} height={filled} />
                {(part + 1) % leafEvery === 0 && part < count - 1 && rate === 1 && (
                  <Leaf
                    x={(side * width) / 2}
                    y={bottom - height + 2}
                    side={side}
                    scale={0.95 * scale}
                  />
                )}
              </g>
            )
          })}
        {plantedId && (
          <g key={plantedId} transform={`translate(0 ${top})`} data-celebrating={celebrating}>
            <g className="focus-tree-crown">
              <Leaf x={0} y={0} side={1} scale={1.25 * scale} rotate={-22} />
              <Leaf x={0} y={0} side={-1} scale={1.25 * scale} rotate={-22} />
              <Leaf x={4} y={4} side={1} scale={1.05 * scale} rotate={14} />
              <Leaf x={-4} y={4} side={-1} scale={1.05 * scale} rotate={14} />
            </g>
            {celebrating &&
              FLYING_LEAVES.map(([x, y, turn]) => (
                <path
                  key={x}
                  className="bamboo-leaf focus-tree-flying"
                  d={LEAF}
                  style={
                    { '--x': `${x * scale}px`, '--y': `${y}px`, '--turn': `${turn}deg` } as CSSProperties
                  }
                />
              ))}
          </g>
        )}
      </g>
    </svg>
  )
}
