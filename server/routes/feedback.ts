import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { FEEDBACK_KINDS, MAX_FEEDBACK_LENGTH } from '../../shared/feedback.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { user } from '../db/schema.ts'
import { feedbackMail, type SendMail } from '../mail.ts'
import { jsonBody } from '../validate.ts'

const DAY_MS = 24 * 60 * 60_000
const MAX_PER_USER = 5
/** Gmail gửi được khoảng 100 thư mỗi ngày, phải chừa phần cho link đặt lại mật khẩu. */
const MAX_TOTAL = 50

const feedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  message: z.string().trim().min(1).max(MAX_FEEDBACK_LENGTH),
  /** Trang đang mở lúc bấm Góp ý. */
  view: z.string().max(40),
})

export function feedbackRoutes(db: Database, sendMail: SendMail) {
  /** Góp ý trong 24 giờ qua, để một người không dùng hết lượt gửi email của app. */
  let recent: { userId: string; at: number }[] = []

  return new Hono<AppEnv>().post('/', jsonBody(feedbackSchema), async (c) => {
    const { userId } = c.var
    const now = Date.now()
    recent = recent.filter(({ at }) => now - at < DAY_MS)
    const own = recent.filter((item) => item.userId === userId)
    if (own.length >= MAX_PER_USER || recent.length >= MAX_TOTAL) {
      return c.json({ message: 'Hôm nay đã nhận đủ góp ý. Bạn gửi lại vào ngày mai nhé.' }, 429)
    }
    // Ghi trước khi gửi, để nhiều yêu cầu cùng lúc cũng không vượt được giới hạn.
    const entry = { userId, at: now }
    recent.push(entry)
    try {
      const [sender] = await db
        .select({ name: user.name, email: user.email })
        .from(user)
        .where(eq(user.id, userId))
      await sendMail(
        feedbackMail({
          ...c.req.valid('json'),
          sender,
          userAgent: c.req.header('user-agent') ?? 'Không rõ',
        }),
      )
    } catch (error) {
      recent = recent.filter((item) => item !== entry)
      console.error('Chưa gửi được góp ý:', error)
      return c.json({ message: 'Chưa gửi được góp ý. Bạn thử lại sau ít phút nhé.' }, 500)
    }
    return c.body(null, 204)
  })
}
