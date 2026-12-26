import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import type { Database } from './db/client.ts'

// Better Auth chỉ đếm số lần thử khi chạy production, và đọc biến này lúc nạp thư viện.
vi.hoisted(() => {
  process.env.NODE_ENV = 'production'
})

const { createAuth } = await import('./auth.ts')
const { openLocalDatabase } = await import('./db/client.ts')

const appUrl = 'https://app.example.com'
let db: Database
let close: () => Promise<void>

beforeAll(async () => {
  ;({ db, close } = await openLocalDatabase())
}, 30_000)

afterAll(() => close())

it('thử mật khẩu quá nhiều thì phải đợi, người ở địa chỉ khác vẫn đăng nhập được', async () => {
  const auth = createAuth(db, {
    appUrl,
    secret: 'chuoi-bi-mat-chi-dung-trong-test-0123456789',
    sendMail: async () => {},
  })
  const signIn = async (ip: string) => {
    const response = await auth.handler(
      new Request(`${appUrl}/api/auth/sign-in/email`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: appUrl,
          'cf-connecting-ip': ip,
          // Render gửi nhiều địa chỉ, phần đầu do người dùng tự đặt được.
          'x-forwarded-for': `${Math.random()}, 172.70.0.1, 10.0.0.1`,
        },
        body: JSON.stringify({ email: 'an@example.com', password: 'sai-mat-khau' }),
      }),
    )
    return response.status
  }

  for (let count = 0; count < 10; count++) expect(await signIn('203.0.113.1')).toBe(401)
  expect(await signIn('203.0.113.1')).toBe(429)
  expect(await signIn('203.0.113.2')).toBe(401)
})
