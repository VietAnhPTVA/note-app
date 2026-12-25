import type { Label } from '../../shared/tasks'

/** Chấm màu của nhãn. Luôn đứng cạnh tên nhãn hoặc tên việc, không thay chữ. */
export const LabelDot = ({ label }: { label: Label }) => (
  <span className="label-dot" data-label={label} aria-hidden="true" />
)
