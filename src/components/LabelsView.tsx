import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { LABELS_KEY } from '../hooks/useLabels'
import { useWorkspace } from '../hooks/useWorkspace'
import { api } from '../lib/api'
import { getSpaceLabels, isDefaultLabel } from '../lib/labels'
import type { Label } from '../types'
import { Dialog } from './Dialog'
import { LabelDialog } from './LabelDialog'
import { LabelDot } from './LabelDot'

export function LabelsView() {
  const { labels, organization } = useWorkspace()
  const client = useQueryClient()
  const organizationId = organization?.id ?? null
  const [editing, setEditing] = useState<{ label?: Label } | null>(null)
  const [deleting, setDeleting] = useState<Label | null>(null)

  const remove = useMutation({
    mutationFn: async (label: Label) => {
      await api('DELETE', `/labels/${label.id}`)
      await client.invalidateQueries({ queryKey: LABELS_KEY })
    },
    onSuccess: () => setDeleting(null),
  })

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Nhãn</h1>
          <p>
            {organization
              ? `Dùng chung cho việc của ${organization.name}, thành viên nào cũng thêm và sửa được.`
              : 'Dùng để phân loại việc cá nhân của bạn.'}
          </p>
        </div>
        <button className="button button-primary" onClick={() => setEditing({})}>
          <Plus />
          Thêm nhãn
        </button>
      </header>

      <section className="card label-card" aria-label="Danh sách nhãn">
        <ul className="label-list">
          {getSpaceLabels(labels, organizationId).map((label) => (
            <li key={label.id}>
              <LabelDot color={label.color} />
              <span>{label.name}</span>
              {isDefaultLabel(label) ? (
                <small>Có sẵn</small>
              ) : (
                <>
                  <button
                    className="icon-button"
                    aria-label={`Sửa nhãn ${label.name}`}
                    onClick={() => setEditing({ label })}
                  >
                    <Pencil />
                  </button>
                  <button
                    className="icon-button icon-button-danger"
                    aria-label={`Xóa nhãn ${label.name}`}
                    onClick={() => {
                      remove.reset()
                      setDeleting(label)
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      {editing && (
        <LabelDialog
          organizationId={organizationId}
          label={editing.label}
          onSaved={() => setEditing(null)}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <Dialog
          title={`Xóa nhãn “${deleting.name}”?`}
          submitLabel="Xóa nhãn"
          danger
          pending={remove.isPending}
          error={remove.error?.message}
          onSubmit={() => remove.mutate(deleting)}
          onClose={() => setDeleting(null)}
        >
          <p>Việc đang gắn nhãn này vẫn còn, chỉ mất nhãn. Không hoàn tác được.</p>
        </Dialog>
      )}
    </div>
  )
}
