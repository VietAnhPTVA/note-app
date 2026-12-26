import { DEFAULT_LABEL_IDS, LABEL_COLORS, type LabelColor } from '../../shared/tasks'
import type { Label, Task } from '../types'

const DEFAULTS: Record<(typeof DEFAULT_LABEL_IDS)[number], Pick<Label, 'name' | 'color'>> = {
  study: { name: 'Học tập', color: 'blue' },
  work: { name: 'Công việc', color: 'violet' },
  personal: { name: 'Cá nhân', color: 'pink' },
}
export const DEFAULT_LABELS: Label[] = DEFAULT_LABEL_IDS.map((id) => ({
  id,
  ...DEFAULTS[id],
  organizationId: null,
}))

export const COLOR_NAMES: Record<LabelColor, string> = {
  blue: 'Xanh dương',
  indigo: 'Xanh tím',
  violet: 'Tím',
  pink: 'Hồng',
  red: 'Đỏ',
  orange: 'Cam',
  yellow: 'Vàng',
  lime: 'Xanh nõn chuối',
  teal: 'Xanh ngọc',
  sky: 'Xanh da trời',
  navy: 'Xanh navy',
  purple: 'Tím đậm',
  plum: 'Đỏ mận',
  coral: 'Hồng cam',
  brown: 'Nâu',
  gray: 'Xám',
  green: 'Xanh lá',
  petrol: 'Xanh cổ vịt',
}

export const isDefaultLabel = (label: Label) =>
  DEFAULT_LABEL_IDS.some((id) => id === label.id)

/** Nhãn vừa bị xóa ở nơi khác thì không tìm thấy, coi như việc không có nhãn. */
export const findLabel = (labels: Label[], id: string | null) =>
  labels.find((label) => label.id === id)

/** Nhãn gắn được cho việc của một không gian: nhãn có sẵn và nhãn của chính không gian đó. */
export const getSpaceLabels = (labels: Label[], organizationId: string | null) =>
  labels.filter((label) => isDefaultLabel(label) || label.organizationId === organizationId)

/** Không gian cá nhân có cả việc tổ chức giao, nên thêm nhãn mà những việc đó đang dùng. */
export function getUsableLabels(labels: Label[], organizationId: string | null, tasks: Task[]) {
  const used = new Set(tasks.map((task) => task.label))
  const own = new Set(getSpaceLabels(labels, organizationId))
  return labels.filter((label) => own.has(label) || used.has(label.id))
}

export const toLabelOptions = (labels: Label[]) =>
  labels.map(({ id, name, color }) => ({ value: id, label: name, dot: color }))

/** Màu ít được dùng nhất, để nhãn mới khó trùng màu với nhãn cũ. */
export function suggestColor(labels: Pick<Label, 'color'>[]) {
  const uses = (color: LabelColor) => labels.filter((label) => label.color === color).length
  return LABEL_COLORS.toSorted((a, b) => uses(a) - uses(b))[0]
}

export const isSameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('vi') === b.trim().toLocaleLowerCase('vi')
