import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { STORAGE_KEY, useStorage } from '../hooks/useStorage'
import { useWorkspace } from '../hooks/useWorkspace'
import { api, apiBytes } from '../lib/api'
import { formatSize } from '../lib/file'
import { createId } from '../lib/id'
import type { Organization, OrganizationFile } from '../types'
import { FileSection } from './FileSection'
import { LoadStatus } from './LoadStatus'
import { StorageMeter } from './StorageMeter'

const FILES_KEY = ['/organization-files']

interface Props {
  organization: Organization
}

export function OrganizationFilesView({ organization }: Props) {
  const { user } = useWorkspace()
  const client = useQueryClient()
  const query = useQuery({
    queryKey: FILES_KEY,
    queryFn: () => api<OrganizationFile[]>('GET', '/organization-files'),
    refetchInterval: 30_000,
  })
  const { data: usage } = useStorage(organization.id)
  const canManage = organization.role !== 'member'
  const refresh = () => {
    void client.invalidateQueries({ queryKey: STORAGE_KEY })
    return client.invalidateQueries({ queryKey: FILES_KEY })
  }

  const upload = async (file: File, thumbnail?: Blob) => {
    const form = new FormData()
    form.set('id', createId())
    form.set('organizationId', organization.id)
    form.set('name', file.name)
    form.set('content', file)
    if (thumbnail) form.set('thumbnail', thumbnail)
    await api('POST', '/organization-files', form)
    await refresh()
  }

  const remove = async (id: string) => {
    await api('DELETE', `/organization-files/${id}`)
    await refresh()
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Tài liệu</h1>
          <p>Mọi thành viên {organization.name} xem và tải xuống được.</p>
        </div>
      </header>
      {query.data ? (
        <section className="card stack file-card">
          {usage && <StorageMeter usage={usage} owner="Nhóm" />}
          <FileSection
            files={query.data
              .filter((file) => file.organizationId === organization.id)
              .map((file) => ({
                id: file.id,
                name: file.name,
                detail: [
                  formatSize(file.size),
                  file.uploaderName,
                  format(file.createdAt, 'dd/MM/yyyy'),
                ]
                  .filter(Boolean)
                  .join(' · '),
                removable: canManage || file.uploaderId === user.id,
                hasThumbnail: file.hasThumbnail,
              }))}
            emptyText="Nhóm chưa có tài liệu nào"
            onUpload={upload}
            onDownload={(id) => apiBytes(`/organization-files/${id}/content`)}
            onLoadThumbnail={(id) => apiBytes(`/organization-files/${id}/thumbnail`)}
            onRemove={remove}
          />
        </section>
      ) : (
        <LoadStatus query={query} onlineOnly="Tài liệu" />
      )}
    </div>
  )
}
