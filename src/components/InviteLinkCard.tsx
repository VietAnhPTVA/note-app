import { useMutation, useQueryClient } from '@tanstack/react-query'
import { INVITE_LINK_DAYS } from '../../shared/limits'
import { ORGANIZATIONS_KEY } from '../hooks/useOrganizations'
import { api } from '../lib/api'
import { formatShort, toKey } from '../lib/date'
import type { InviteLink, Organization } from '../types'

interface Props {
  organization: Organization
  onShare: (link: InviteLink) => void
}

/** Link mời chung: tạo, gửi, tắt. Mỗi nhóm có tối đa một link. */
export function InviteLinkCard({ organization, onShare }: Props) {
  const client = useQueryClient()
  const { id: organizationId, inviteLink } = organization
  const refresh = () => client.invalidateQueries({ queryKey: ORGANIZATIONS_KEY })

  const create = useMutation({
    mutationFn: async () => {
      const link = await api<InviteLink>('POST', '/organization-links', { organizationId })
      await refresh()
      return link
    },
    onSuccess: onShare,
  })
  const disable = useMutation({
    mutationFn: async () => {
      await api('DELETE', `/organization-links/${organizationId}`)
      await refresh()
    },
  })
  const error = create.error ?? disable.error

  return (
    <section className="card stack">
      <div>
        <h2>Link mời cả nhóm</h2>
        <p className="hint">
          {inviteLink
            ? `Link đang bật đến ${formatShort(toKey(new Date(inviteLink.expiresAt)))}. Ai có link cũng vào được nhóm.`
            : `Gửi một link cho nhiều người. Ai có link cũng vào được nhóm, trong ${INVITE_LINK_DAYS} ngày.`}
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error.message}
        </p>
      )}
      <div className="invite-link-actions">
        {inviteLink ? (
          <>
            <button className="button button-primary" onClick={() => onShare(inviteLink)}>
              Gửi link nhóm
            </button>
            <button
              className="button button-danger-text"
              disabled={disable.isPending}
              onClick={() => disable.mutate()}
            >
              Tắt link
            </button>
          </>
        ) : (
          <button
            className="button button-primary"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            Tạo link nhóm
          </button>
        )}
      </div>
    </section>
  )
}
