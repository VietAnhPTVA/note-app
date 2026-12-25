import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ORGANIZATIONS_KEY } from '../hooks/useOrganizations'
import { authClient, unwrap } from '../lib/auth'
import { signOut } from '../lib/push'
import type { CurrentUser } from '../types'

interface Props {
  invitationId: string
  user: CurrentUser
  /** Nhận id tổ chức vừa vào, hoặc null nếu bỏ qua lời mời. */
  onDone: (organizationId: string | null) => void
}

export function InviteScreen({ invitationId, user, onDone }: Props) {
  const client = useQueryClient()
  const invitation = useQuery({
    queryKey: ['invitation', invitationId, user.id],
    queryFn: () => unwrap(authClient.organization.getInvitation({ query: { id: invitationId } })),
    retry: false,
  })
  const accept = useMutation({
    mutationFn: async () => {
      const { member } = await unwrap(authClient.organization.acceptInvitation({ invitationId }))
      await client.invalidateQueries({ queryKey: ORGANIZATIONS_KEY })
      return member.organizationId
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
              <p>{invitation.data.inviterEmail} mời bạn cùng làm việc trong tổ chức này.</p>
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
                {invitation.error?.message} Bạn đang đăng nhập bằng {user.email}.
              </p>
            </div>
            <button className="button" onClick={signOut}>
              Đổi tài khoản
            </button>
            <button className="button button-primary" onClick={() => onDone(null)}>
              Về lịch của tôi
            </button>
          </>
        )}
      </div>
    </main>
  )
}
