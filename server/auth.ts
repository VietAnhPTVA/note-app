import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import type { Database } from './db/client.ts'
import * as schema from './db/schema.ts'
import { resetPasswordMail, type SendMail } from './mail.ts'

interface Options {
  /** Địa chỉ người dùng mở app, ví dụ http://localhost:5173. */
  appUrl: string
  secret?: string
  sendMail: SendMail
}

export function createAuth(db: Database, { appUrl, secret, sendMail }: Options) {
  return betterAuth({
    baseURL: appUrl,
    secret,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      // Không chờ gửi xong: email có tài khoản mà trả lời chậm hơn thì người lạ dò ra được.
      sendResetPassword: async ({ user, token }) => {
        const url = new URL(`/?reset=${token}`, appUrl).href
        sendMail(resetPasswordMail(user.email, url)).catch((error) =>
          console.error('Chưa gửi được email đặt lại mật khẩu:', error),
        )
      },
    },
    plugins: [
      organization({
        invitationExpiresIn: 7 * 24 * 60 * 60,
        cancelPendingInvitationsOnReInvite: true,
        // App chưa xác minh email. Người mời tự gửi link chứa id ngẫu nhiên,
        // và tài khoản nhận phải đăng ký đúng email được mời.
        requireEmailVerificationOnInvitation: false,
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
