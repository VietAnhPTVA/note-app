import { encode } from 'uqr'

interface Props {
  value: string
  label: string
}

/** Luôn là ô đen trên nền trắng, kể cả giao diện tối, vì nhiều máy không quét được mã đảo màu. */
export function QrCode({ value, label }: Props) {
  // Viền trắng 4 ô là mức chuẩn QR yêu cầu để máy quét nhận ra mã.
  const { size, data } = encode(value, { ecc: 'M', border: 4 })
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')

  return (
    <svg
      className="qr-code"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
