import { QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import App from './App'
import { AuthScreen } from './components/AuthScreen'
import { InviteScreen } from './components/InviteScreen'
import { ResetPasswordScreen } from './components/ResetPasswordScreen'
import { authClient, readResetLink } from './lib/auth'
import { readInvite } from './lib/invite'
import { createQueryClient } from './lib/query'

/** Đổi `key` theo tài khoản để người sau không thấy dữ liệu đã tải của người trước. */
function QueryScope({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** Chọn màn theo link đặt lại mật khẩu, trạng thái đăng nhập và lời mời trên URL. */
export function Root() {
  const { data: session, isPending, error, refetch } = authClient.useSession()
  const [invite, setInvite] = useState(readInvite)
  const [resetLink] = useState(readResetLink)
  const [joinedId, setJoinedId] = useState<string | null>(null)

  if (resetLink) {
    return (
      <QueryScope key="reset">
        <ResetPasswordScreen token={resetLink.token} />
      </QueryScope>
    )
  }

  if (session) {
    return (
      <QueryScope key={session.user.id}>
        {invite ? (
          <InviteScreen
            invite={invite}
            user={session.user}
            onDone={(organizationId) => {
              window.history.replaceState(null, '', window.location.pathname)
              setJoinedId(organizationId)
              setInvite(null)
            }}
          />
        ) : (
          <App user={session.user} initialOrganizationId={joinedId} />
        )}
      </QueryScope>
    )
  }

  if (isPending) return <p className="screen-message">Đang tải…</p>
  if (error) {
    return (
      <div className="screen-message" role="alert">
        <p>Chưa kết nối được máy chủ.</p>
        <button className="button" onClick={() => refetch()}>
          Thử lại
        </button>
      </div>
    )
  }
  return (
    <QueryScope key="guest">
      <AuthScreen inviteType={invite?.type} />
    </QueryScope>
  )
}
