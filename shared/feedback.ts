export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  bug: 'Báo lỗi',
  idea: 'Đề xuất',
  other: 'Khác',
}

export const MAX_FEEDBACK_LENGTH = 2000
