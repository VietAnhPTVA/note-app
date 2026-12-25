import { randomBytes, randomUUID } from 'node:crypto'
import { and, count, eq, gt } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { INVITE_LINK_DAYS, MAX_MEMBERS } from '../../shared/limits.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { member, organization, organizationLink } from '../db/schema.ts'
import { idSchema, jsonBody } from '../validate.ts'
import { canManage } from './organizations.ts'

const FORBIDDEN = { message: 'Chỉ người quản lý nhóm mới đổi được link mời' }
const INVALID = { message: 'Link mời đã hết hạn hoặc đã bị tắt.' }

/** Link mời chung của tổ chức. Lời mời theo email thì đi qua Better Auth. */
export function organizationLinkRoutes(db: Database) {
  const isManager = async (organizationId: string, userId: string) => {
    const rows = await db
      .select({ role: member.role })
      .from(member)
      .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
    return rows.some((row) => canManage(row.role))
  }
  const isValidLink = (token: string) =>
    and(eq(organizationLink.token, token), gt(organizationLink.expiresAt, new Date()))

  return new Hono<AppEnv>()
    // Tạo lại thì link cũ hết dùng được.
    .post('/', jsonBody(z.object({ organizationId: idSchema })), async (c) => {
      const { organizationId } = c.req.valid('json')
      if (!(await isManager(organizationId, c.var.userId))) return c.json(FORBIDDEN, 403)

      const link = {
        token: randomBytes(24).toString('base64url'),
        expiresAt: new Date(Date.now() + INVITE_LINK_DAYS * 24 * 60 * 60 * 1000),
      }
      await db
        .insert(organizationLink)
        .values({ organizationId, ...link })
        .onConflictDoUpdate({ target: organizationLink.organizationId, set: link })
      return c.json(link, 201)
    })
    .delete('/:organizationId', async (c) => {
      const organizationId = c.req.param('organizationId')
      if (!(await isManager(organizationId, c.var.userId))) return c.json(FORBIDDEN, 403)
      await db.delete(organizationLink).where(eq(organizationLink.organizationId, organizationId))
      return c.body(null, 204)
    })
    .get('/:token', async (c) => {
      const [found] = await db
        .select({ organizationName: organization.name })
        .from(organizationLink)
        .innerJoin(organization, eq(organizationLink.organizationId, organization.id))
        .where(isValidLink(c.req.param('token')))
      return found ? c.json(found) : c.json(INVALID, 404)
    })
    .post('/:token/join', async (c) => {
      const { userId } = c.var
      const result = await db.transaction(async (tx) => {
        // Khóa dòng link để bấm hai lần không thành hai thành viên và không vượt số người tối đa.
        const [link] = await tx
          .select({ organizationId: organizationLink.organizationId })
          .from(organizationLink)
          .where(isValidLink(c.req.param('token')))
          .for('update')
        if (!link) return 'invalid'
        const { organizationId } = link

        const [joined] = await tx
          .select({ id: member.id })
          .from(member)
          .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
        if (joined) return link

        const [{ total }] = await tx
          .select({ total: count() })
          .from(member)
          .where(eq(member.organizationId, organizationId))
        if (total >= MAX_MEMBERS) return 'full'

        await tx.insert(member).values({
          id: randomUUID(),
          organizationId,
          userId,
          role: 'member',
          createdAt: new Date(),
        })
        return link
      })
      if (result === 'invalid') return c.json(INVALID, 404)
      if (result === 'full') {
        return c.json({ message: `Nhóm đã đủ ${MAX_MEMBERS} thành viên` }, 409)
      }
      return c.json(result)
    })
}
