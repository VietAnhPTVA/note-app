import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { ORGANIZATIONS_KEY } from '../hooks/useOrganizations'
import { authClient, unwrap } from '../lib/auth'
import { createId } from '../lib/id'
import { Dialog } from './Dialog'

interface Props {
  onCreated: (organizationId: string) => void
  onClose: () => void
}

export function CreateOrganizationDialog({ onCreated, onClose }: Props) {
  const nameId = useId()
  const client = useQueryClient()
  const [name, setName] = useState('')

  const create = useMutation({
    mutationFn: async () => {
      // Slug là trường bắt buộc của Better Auth, app chưa dùng tới nên đặt ngẫu nhiên.
      const input = { name: name.trim(), slug: createId() }
      const organization = await unwrap(authClient.organization.create(input))
      await client.invalidateQueries({ queryKey: ORGANIZATIONS_KEY })
      return organization.id
    },
    onSuccess: onCreated,
  })

  return (
    <Dialog
      title="Tạo nhóm"
      submitLabel="Tạo nhóm"
      pending={create.isPending}
      error={create.error?.message}
      onSubmit={() => name.trim() && create.mutate()}
      onClose={onClose}
    >
      <div className="form-field">
        <label htmlFor={nameId}>Tên nhóm</label>
        <input
          id={nameId}
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Bài tập lớn, Phòng trọ, Gia đình"
          maxLength={80}
          autoFocus
          required
        />
      </div>
    </Dialog>
  )
}
