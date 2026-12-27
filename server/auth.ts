import { betterAuth } from 'better-auth'
import { APIError } from 'better-auth/api'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import { and, eq } from 'drizzle-orm'
import { MAX_OWNED_ORGANIZATIONS } from '../shared/limits.ts'
import type { Database } from './db/client.ts'
import * as schema from './db/schema.ts'
import { resetPasswordMail, type SendMail } from './mail.ts'

const MINUTE = 60

/** Số lần thử của mỗi địa chỉ IP. Mặc định của Better Auth cho thử mật khẩu hơn 25.000 lần mỗi ngày. */
const RATE_LIMITS = {
  '/sign-in/email': { window: 5 * MINUTE, max: 10 },
  '/change-password': { window: 5 * MINUTE, max: 10 },
  '/sign-up/email': { window: 60 * MINUTE, max: 10 },
  // Gmail gửi được khoảng 100 thư mỗi ngày, không để một người dùng hết.
  '/request-password-reset': { window: 60 * MINUTE, max: 5 },
}

interface Options {
  /** Địa chỉ người dùng mở app, ví dụ http://localhost:5173. */
  appUrl: string
  secret?: string
  sendMail: SendMail
  adminEmail?: string | null
}

export function createAuth(db: Database, { appUrl, secret, sendMail, adminEmail }: Options) {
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
    databaseHooks: {
      user: {
        create: {
          // App chưa xác minh email. Không chặn thì tài khoản admin bị xóa rồi, người lạ đăng ký lại
          // bằng email đó là thành admin.
          before: async ({ email }) => {
            if (email.toLowerCase() !== adminEmail) return
            throw new APIError('UNPROCESSABLE_ENTITY', {
              code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
              message: 'User already exists. Use another email.',
            })
          },
        },
      },
    },
    rateLimit: { customRules: RATE_LIMITS },
    advanced: {
      ipAddress: {
        // Render đứng sau Cloudflare. `x-forwarded-for` ở đó có nhiều địa chỉ nên Better Auth bỏ qua,
        // rồi tính chung mọi người vào một giới hạn. Cloudflare luôn tự ghi `cf-connecting-ip`, người
        // dùng không giả được. Chuyển sang nơi không có Cloudflare thì phải bỏ header này.
        ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'],
      },
    },
    plugins: [
      organization({
        organizationLimit: async ({ id }) => {
          const { member } = schema
          const isOwner = and(eq(member.userId, id), eq(member.role, 'owner'))
          return (await db.$count(member, isOwner)) >= MAX_OWNED_ORGANIZATIONS
        },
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
