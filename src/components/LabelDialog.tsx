import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { LABEL_COLORS, MAX_LABEL_NAME_LENGTH } from '../../shared/tasks'
import { LABELS_KEY } from '../hooks/useLabels'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import { createId } from '../lib/id'
import { COLOR_NAMES, getSpaceLabels, isSameName, suggestColor } from '../lib/labels'
import type { Label } from '../types'
import { Dialog } from './Dialog'

interface Props {
  /** Nơi nhận nhãn mới: id tổ chức, hoặc null là nhãn cá nhân. */
  organizationId: string | null
  /** Có label thì là sửa. */
  label?: Label
  onSaved: (id: string) => void
  onClose: () => void
}

export function LabelDialog({ organizationId, label, onSaved, onClose }: Props) {
  const nameId = useId()
  const colorName = useId()
  const client = useQueryClient()
  const spaceLabels = getSpaceLabels(useWorkspace().labels, organizationId)
  const [name, setName] = useState(label?.name ?? '')
  const [color, setColor] = useState(label?.color ?? suggestColor(spaceLabels))

  const save = useMutation({
    mutationFn: async () => {
      const input = { name: name.trim(), color }
      if (spaceLabels.some((item) => item.id !== label?.id && isSameName(item.name, input.name))) {
        throw new Error('Đã có nhãn tên này')
      }
      const id = label?.id ?? createId()
      if (label) await api('PATCH', `/labels/${id}`, input)
      else await api('POST', '/labels', { ...input, id, organizationId })
      await client.invalidateQueries({ queryKey: LABELS_KEY })
      return id
    },
    onSuccess: onSaved,
  })

  return (
    <Dialog
      title={label ? 'Sửa nhãn' : 'Thêm nhãn'}
      submitLabel={label ? 'Lưu nhãn' : 'Tạo nhãn'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={() => name.trim() && save.mutate()}
      onClose={onClose}
    >
      <div className="form-field">
        <label htmlFor={nameId}>Tên nhãn</label>
        <input
          id={nameId}
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Sức khỏe"
          maxLength={MAX_LABEL_NAME_LENGTH}
          autoFocus
          required
        />
      </div>
      <fieldset className="form-field">
        <legend>Màu</legend>
        <div className="color-options">
          {LABEL_COLORS.map((value) => (
            <label key={value} data-color={value} title={COLOR_NAMES[value]}>
              <input
                type="radio"
                name={colorName}
                checked={color === value}
                onChange={() => setColor(value)}
                aria-label={COLOR_NAMES[value]}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </Dialog>
  )
}
