import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ORGANIZATIONS_KEY } from '../hooks/useOrganizations'
import { authClient, unwrap } from '../lib/auth'
import { api } from '../lib/api'
import type { Invite } from '../lib/invite'
import { signOut } from '../lib/sign-out'
import type { CurrentUser } from '../types'

interface Invitation {
  organizationName: string
  /** Chỉ có ở lời mời theo email. */
  inviterEmail?: string
}

/** Lời mời theo email đi qua Better Auth, link chung đi qua API của app. */
const loadInvite = ({ type, id }: Invite): Promise<Invitation> =>
  type === 'link'
    ? api('GET', `/organization-links/${encodeURIComponent(id)}`)
    : unwrap(authClient.organization.getInvitation({ query: { id } }))

async function acceptInvite({ type, id }: Invite) {
  if (type === 'link') {
    const path = `/organization-links/${encodeURIComponent(id)}/join`
    return (await api<{ organizationId: string }>('POST', path)).organizationId
  }
  const accepted = await unwrap(authClient.organization.acceptInvitation({ invitationId: id }))
  return accepted.member.organizationId
}

interface Props {
  invite: Invite
  user: CurrentUser
  /** Nhận id tổ chức vừa vào, hoặc null nếu bỏ qua lời mời. */
  onDone: (organizationId: string | null) => void
}

export function InviteScreen({ invite, user, onDone }: Props) {
  const client = useQueryClient()
  const invitation = useQuery({
    queryKey: ['invitation', invite, user.id],
    queryFn: () => loadInvite(invite),
    retry: false,
  })
  const accept = useMutation({
    mutationFn: async () => {
      const organizationId = await acceptInvite(invite)
      await client.invalidateQueries({ queryKey: ORGANIZATIONS_KEY })
      return organizationId
    },
    onSuccess: onDone,
  })

  if (invitation.isPending) return <p className="screen-message">Đang tải…</p>

  return (
    <main className="auth">
      <div className="card stack">
        {invitation.data ? (
          <>
            <div>
              <h1>Vào {invitation.data.organizationName}</h1>
              <p>
                {invitation.data.inviterEmail
                  ? `${invitation.data.inviterEmail} mời bạn cùng làm việc trong nhóm này.`
                  : 'Bạn được mời cùng làm việc trong nhóm này.'}
              </p>
            </div>
            {accept.error && (
              <p className="form-error" role="alert">
                {accept.error.message}
              </p>
            )}
            <button
              className="button button-primary"
              disabled={accept.isPending}
              onClick={() => accept.mutate()}
            >
              Tham gia
            </button>
            <button className="button" onClick={() => onDone(null)}>
              Để sau
            </button>
          </>
        ) : (
          <>
            <div>
              <h1>Chưa mở được lời mời</h1>
              <p>
                {invitation.error?.message}{' '}
                {invite.type === 'email'
                  ? `Bạn đang đăng nhập bằng ${user.email}.`
                  : 'Bạn hỏi người mời để lấy link mới.'}
              </p>
            </div>
            {invite.type === 'email' && (
              <button className="button" onClick={signOut}>
                Đổi tài khoản
              </button>
            )}
            <button className="button button-primary" onClick={() => onDone(null)}>
              Về lịch của tôi
            </button>
          </>
        )}
      </div>
    </main>
  )
}
