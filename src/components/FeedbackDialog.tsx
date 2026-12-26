import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import {
  FEEDBACK_KIND_LABELS,
  FEEDBACK_KINDS,
  MAX_FEEDBACK_LENGTH,
  type FeedbackKind,
} from '../../shared/feedback'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import type { View } from '../types'
import { Dialog } from './Dialog'
import { SegmentedField } from './SegmentedField'

const KIND_OPTIONS = FEEDBACK_KINDS.map((kind) => ({
  value: kind,
  label: FEEDBACK_KIND_LABELS[kind],
}))

const PLACEHOLDERS: Record<FeedbackKind, string> = {
  bug: 'Ví dụ: Bấm tick ở trang Tuần nhưng việc không gạch ngang',
  idea: 'Ví dụ: Muốn xem được việc của cả tháng trên một danh sách',
  other: 'Bạn muốn nhắn gì cho BusyBamboo?',
}

interface Props {
  /** Trang đang mở, gửi kèm để biết góp ý nói về chỗ nào. */
  view: View
  onSent: () => void
  onClose: () => void
}

export function FeedbackDialog({ view, onSent, onClose }: Props) {
  const { user } = useWorkspace()
  const messageId = useId()
  const [kind, setKind] = useState<FeedbackKind>('bug')
  const [message, setMessage] = useState('')

  const send = useMutation({
    mutationFn: () => api('POST', '/feedback', { kind, message: message.trim(), view }),
    onSuccess: onSent,
  })

  return (
    <Dialog
      title="Góp ý"
      submitLabel={send.isPending ? 'Đang gửi…' : 'Gửi góp ý'}
      pending={send.isPending}
      error={send.error?.message}
      onSubmit={() => message.trim() && send.mutate()}
      onClose={onClose}
    >
      <SegmentedField label="Loại góp ý" value={kind} options={KIND_OPTIONS} onChange={setKind} />
      <div className="form-field">
        <label htmlFor={messageId}>Nội dung</label>
        <textarea
          id={messageId}
          className="input"
          rows={5}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={PLACEHOLDERS[kind]}
          maxLength={MAX_FEEDBACK_LENGTH}
          autoFocus
          required
        />
      </div>
      <p className="hint break-anywhere">
        Gửi kèm tên của bạn, trang đang mở và loại trình duyệt. Trả lời sẽ gửi tới {user.email}.
      </p>
    </Dialog>
  )
}
