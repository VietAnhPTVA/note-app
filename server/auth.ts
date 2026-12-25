import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import type { Database } from './db/client.ts'
import * as schema from './db/schema.ts'

interface Options {
  /** Địa chỉ người dùng mở app, ví dụ http://localhost:5173. */
  appUrl: string
  secret?: string
}

export function createAuth(db: Database, { appUrl, secret }: Options) {
  return betterAuth({
    baseURL: appUrl,
    secret,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true },
    plugins: [
      organization({
        invitationExpiresIn: 7 * 24 * 60 * 60,
        cancelPendingInvitationsOnReInvite: true,
        // App chưa gửi được email nên chưa xác minh email. Người mời tự gửi link chứa id ngẫu nhiên,
        // và tài khoản nhận phải đăng ký đúng email được mời.
        requireEmailVerificationOnInvitation: false,
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
