import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type ReactNode } from 'react'
import { MAX_NOTE_LENGTH } from '../../shared/tasks'
import { IDEAS_PATH } from '../hooks/useIdeas'
import { api } from '../lib/api'
import { createId } from '../lib/id'
import type { Idea } from '../types'
import { Dialog } from './Dialog'
import { StepsField } from './StepsField'

interface Props {
  /** Có idea thì là sửa. */
  idea?: Idea
  /** Mặc định là "Ghi ý tưởng" hoặc "Sửa ý tưởng". */
  title?: string
  /** Nằm giữa tiêu đề và form. */
  header?: ReactNode
  defaultTitle?: string
  onTitleChange?: (title: string) => void
  onSaved: (id: string) => void
  onClose: () => void
}

export function IdeaDialog({
  idea,
  title: heading = idea ? 'Sửa ý tưởng' : 'Ghi ý tưởng',
  header,
  defaultTitle = '',
  onTitleChange,
  onSaved,
  onClose,
}: Props) {
  const titleId = useId()
  const noteId = useId()
  const client = useQueryClient()
  const [title, setTitle] = useState(idea?.title ?? defaultTitle)
  const [note, setNote] = useState(idea?.note ?? '')
  const [directions, setDirections] = useState(idea?.directions ?? [])

  const save = useMutation({
    mutationFn: async () => {
      const input = {
        title: title.trim(),
        note: note.trim(),
        directions: directions
          .map((item) => ({ ...item, title: item.title.trim() }))
          .filter((item) => item.title),
      }
      const id = idea?.id ?? createId()
      if (idea) {
        await api('PATCH', `${IDEAS_PATH}/${id}`, input)
      } else {
        const createdAt = new Date().toISOString()
        await api('POST', IDEAS_PATH, { ...input, id, status: 'new', createdAt })
      }
      await client.invalidateQueries({ queryKey: [IDEAS_PATH] })
      return id
    },
    onSuccess: onSaved,
  })

  return (
    <Dialog
      title={heading}
      wide={Boolean(header)}
      submitLabel={idea ? 'Lưu' : 'Lưu ý tưởng'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={() => title.trim() && save.mutate()}
      onClose={onClose}
    >
      {header}
      <div className="form-field">
        <label htmlFor={titleId}>Ý tưởng</label>
        <input
          id={titleId}
          className="input"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            onTitleChange?.(event.target.value)
          }}
          placeholder="Ví dụ: Làm kênh dạy React"
          maxLength={200}
          autoFocus
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor={noteId}>Ghi thêm</label>
        <textarea
          id={noteId}
          className="input"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Vì sao nghĩ tới, làm cho ai, cần gì"
          maxLength={MAX_NOTE_LENGTH}
        />
      </div>
      <StepsField
        steps={directions}
        onChange={setDirections}
        legend="Hướng đi"
        addLabel="Thêm hướng đi"
        placeholder="Ví dụ: Quay thử một video ngắn"
      />
    </Dialog>
  )
}
