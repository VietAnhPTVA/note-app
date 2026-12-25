import type { LabelColor } from '../../shared/tasks'

/** Chấm màu của nhãn, chỉ để trang trí nên luôn đi kèm chữ. */
export const LabelDot = ({ color }: { color: LabelColor }) => (
  <span className="label-dot" data-color={color} aria-hidden="true" />
)
