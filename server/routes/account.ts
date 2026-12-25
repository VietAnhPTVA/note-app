import { APIError } from 'better-auth/api'
import { asc, eq, inArray } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { findSuccessor } from '../../shared/organizations.ts'
import type { AppEnv } from '../app.ts'
import type { Auth } from '../auth.ts'
import type { Database } from '../db/client.ts'
import { invitation, member, organization, user, verification } from '../db/schema.ts'
import type { CalendarSync } from '../google/sync.ts'
import { jsonBody } from '../validate.ts'

const MAX_ATTEMPTS = 5
const ATTEMPT_WINDOW_MS = 15 * 60_000

const deleteSchema = z.object({ password: z.string().min(1).max(128) })

/**
 * Xóa tài khoản. Dữ liệu cá nhân tự xóa theo nhờ khóa ngoại. Nhóm còn người khác thì giữ nguyên và
 * có chủ sở hữu mới, nhóm chỉ có một mình thì xóa luôn.
 */
async function deleteAccount(db: Database, userId: string) {
  await db.transaction(async (tx) => {
    const joined = tx
      .select({ id: member.organizationId })
      .from(member)
      .where(eq(member.userId, userId))
    // Khóa nhóm rồi tới thành viên, để không ai vào, rời hay cùng xóa tài khoản trong lúc chọn chủ mới.
    const organizations = await tx
      .select({ id: organization.id })
      .from(organization)
      .where(inArray(organization.id, joined))
      .orderBy(organization.id)
      .for('update')

    for (const { id } of organizations) {
      const members = await tx
        .select()
        .from(member)
        .where(eq(member.organizationId, id))
        .orderBy(asc(member.createdAt), asc(member.id))
        .for('update')
      const successor = findSuccessor(members, userId)
      if (!successor) {
        await tx.delete(organization).where(eq(organization.id, id))
        continue
      }
      if (members.some((item) => item.userId === userId && item.role === 'owner')) {
        await tx.update(member).set({ role: 'owner' }).where(eq(member.id, successor.id))
      }
      // Lời mời đã gửi vẫn dùng được, thay vì bị xóa theo người mời.
      await tx
        .update(invitation)
        .set({ inviterId: successor.userId })
        .where(eq(invitation.organizationId, id))
    }

    const [deleted] = await tx.delete(user).where(eq(user.id, userId)).returning()
    if (!deleted) return
    // Hai bảng này giữ email và id người dùng mà không có khóa ngoại.
    await tx.delete(invitation).where(eq(invitation.email, deleted.email))
    await tx.delete(verification).where(eq(verification.value, userId))
  })
}

export function accountRoutes(db: Database, auth: Auth, calendarSync: CalendarSync | null) {
  /** Số lần nhập sai gần đây, để người cầm máy đang đăng nhập không dò được mật khẩu. */
  const attempts = new Map<string, { count: number; until: number }>()

  return new Hono<AppEnv>().post('/delete', jsonBody(deleteSchema), async (c) => {
    const { userId } = c.var
    const now = Date.now()
    for (const [id, { until }] of attempts) if (until <= now) attempts.delete(id)
    const attempt = attempts.get(userId) ?? { count: 0, until: now + ATTEMPT_WINDOW_MS }
    if (attempt.count >= MAX_ATTEMPTS) {
      return c.json({ message: 'Bạn nhập sai quá nhiều lần. Đợi 15 phút rồi thử lại.' }, 429)
    }
    // Đếm trước khi kiểm tra, để gửi nhiều yêu cầu cùng lúc cũng không vượt được giới hạn.
    attempts.set(userId, { ...attempt, count: attempt.count + 1 })
    try {
      await auth.api.verifyPassword({ body: c.req.valid('json'), headers: c.req.raw.headers })
    } catch (error) {
      if (!(error instanceof APIError) || error.body?.code !== 'INVALID_PASSWORD') throw error
      return c.json({ message: 'Mật khẩu chưa đúng.' }, 400)
    }
    attempts.delete(userId)

    // Trước khi xóa, vì token cần để thu hồi quyền nằm trong dữ liệu sắp mất.
    await calendarSync?.disconnect(userId)
    await deleteAccount(db, userId)
    return c.body(null, 204)
  })
}
