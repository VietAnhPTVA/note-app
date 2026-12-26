import { QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { useEffect, useState, type ReactNode } from 'react'
import App from './App'
import { AuthScreen } from './components/AuthScreen'
import { InviteScreen } from './components/InviteScreen'
import { ResetPasswordScreen } from './components/ResetPasswordScreen'
import { SignOutScreen } from './components/SignOutScreen'
import { authClient, readResetToken } from './lib/auth'
import { setOffline } from './lib/connection'
import { readInvite } from './lib/invite'
import {
  clearOfflineStore,
  createPersistOptions,
  openOfflineStore,
  readOfflineUser,
} from './lib/offline-store'
import { createQueryClient } from './lib/query'
import { isSignOutPending } from './lib/sign-out'
import type { CurrentUser } from './types'

/** Chưa hỏi được phiên đăng nhập sau chừng này thì mở bằng dữ liệu trên máy. */
const SESSION_TIMEOUT_MS = 5_000

/** Đổi `key` theo màn để mỗi màn có dữ liệu riêng. */
function QueryScope({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** Như `QueryScope`, có thêm bản lưu trên máy. Đổi `key` theo tài khoản để không lẫn dữ liệu. */
function UserScope({ userId, children }: { userId: string; children: ReactNode }) {
  const [client] = useState(createQueryClient)
  const [persistOptions] = useState(() => createPersistOptions(userId))
  return (
    <PersistQueryClientProvider client={client} persistOptions={persistOptions}>
      {children}
    </PersistQueryClientProvider>
  )
}

/**
 * Người dùng để mở app: theo máy chủ, hoặc theo dữ liệu trên máy khi không hỏi được máy chủ.
 * `isPending` là còn chờ một trong hai.
 */
function useCurrentUser() {
  const { data: session, isPending, error, refetch } = authClient.useSession()
  // undefined là chưa đọc xong.
  const [offlineUser, setOfflineUser] = useState<CurrentUser | null>()
  const [isSlow, setIsSlow] = useState(false)
  const user = session?.user
  const isUnreachable = !user && (Boolean(error) || (isPending && isSlow))
  const isSignedOut = !user && !isPending && !error

  useEffect(() => {
    void readOfflineUser().then(setOfflineUser)
    const timer = setTimeout(() => setIsSlow(true), SESSION_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (user) void openOfflineStore(user).then(() => setOfflineUser(user))
  }, [user])
  useEffect(() => {
    if (isSignedOut) void clearOfflineStore().then(() => setOfflineUser(null))
  }, [isSignedOut])
  useEffect(() => {
    if (isUnreachable) setOffline(true)
  }, [isUnreachable])

  return {
    user: user ?? (isUnreachable ? offlineUser : null),
    isPending: isPending || (Boolean(error) && offlineUser === undefined),
    error,
    refetch,
  }
}

export function Root() {
  const [signingOut] = useState(isSignOutPending)
  return signingOut ? <SignOutScreen /> : <Main />
}

/** Chọn màn theo link đặt lại mật khẩu, trạng thái đăng nhập và lời mời trên URL. */
function Main() {
  const { user, isPending, error, refetch } = useCurrentUser()
  const [invite, setInvite] = useState(readInvite)
  const [resetToken] = useState(readResetToken)
  const [joinedId, setJoinedId] = useState<string | null>(null)

  if (resetToken) {
    return (
      <QueryScope key="reset">
        <ResetPasswordScreen token={resetToken} />
      </QueryScope>
    )
  }

  if (user) {
    return (
      <UserScope key={user.id} userId={user.id}>
        {invite ? (
          <InviteScreen
            invite={invite}
            user={user}
            onDone={(organizationId) => {
              window.history.replaceState(null, '', window.location.pathname)
              setJoinedId(organizationId)
              setInvite(null)
            }}
          />
        ) : (
          <App user={user} initialOrganizationId={joinedId} />
        )}
      </UserScope>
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
