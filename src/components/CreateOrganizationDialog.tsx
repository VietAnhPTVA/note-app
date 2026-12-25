import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { GROUP_TEMPLATES, type GroupTemplateId } from '../../shared/group-templates'
import { ORGANIZATIONS_KEY } from '../hooks/useOrganizations'
import { api } from '../lib/api'
import { authClient, unwrap } from '../lib/auth'
import { toKey } from '../lib/date'
import { createId } from '../lib/id'
import { Dialog } from './Dialog'
import { GroupTemplateField } from './GroupTemplateField'

interface Props {
  onCreated: (organizationId: string) => void
  onClose: () => void
}

export function CreateOrganizationDialog({ onCreated, onClose }: Props) {
  const nameId = useId()
  const client = useQueryClient()
  const [name, setName] = useState('')
  const [template, setTemplate] = useState<GroupTemplateId | null>(null)
  // Nhóm đã tạo mà chưa thêm được mẫu thì bấm lại chỉ thêm mẫu, không tạo nhóm thứ hai.
  const [createdId, setCreatedId] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: async () => {
      let organizationId = createdId
      if (!organizationId) {
        // Slug là trường bắt buộc của Better Auth, app chưa dùng tới nên đặt ngẫu nhiên.
        const input = { name: name.trim(), slug: createId() }
        organizationId = (await unwrap(authClient.organization.create(input))).id
        setCreatedId(organizationId)
      }
      if (template) {
        const today = toKey(new Date())
        await api('POST', '/organization-templates', { organizationId, template, today })
      }
      // Mẫu thêm cả nhãn lẫn việc, nên tải lại hết trước khi mở nhóm.
      await client.invalidateQueries()
      return organizationId
    },
    onSuccess: onCreated,
    onError: () => client.invalidateQueries({ queryKey: ORGANIZATIONS_KEY }),
  })

  const pickTemplate = (next: GroupTemplateId | null) => {
    // Tên đang trống hoặc do mẫu trước điền thì điền theo mẫu mới, tên tự gõ thì giữ.
    if (name === (template ? GROUP_TEMPLATES[template].name : '')) {
      setName(next ? GROUP_TEMPLATES[next].name : '')
    }
    setTemplate(next)
  }

  return (
    <Dialog
      title="Tạo nhóm"
      submitLabel="Tạo nhóm"
      pending={create.isPending}
      error={create.error?.message}
      onSubmit={() => name.trim() && create.mutate()}
      onClose={onClose}
    >
      <GroupTemplateField value={template} onChange={pickTemplate} />
      <div className="form-field">
        <label htmlFor={nameId}>Tên nhóm</label>
        <input
          id={nameId}
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Nhóm Marketing K65"
          maxLength={80}
          disabled={createdId !== null}
          required
        />
      </div>
    </Dialog>
  )
}
