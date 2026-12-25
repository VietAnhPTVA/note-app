import { and, eq, gt, inArray } from 'drizzle-orm'
import { Hono } from 'hono'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { invitation, member, organization, organizationLink, user } from '../db/schema.ts'

export const canManage = (role: string) => role === 'owner' || role === 'admin'

/** Chỉ để đọc. Tạo tổ chức, mời, đổi vai trò, xóa đều đi qua /api/auth/organization của Better Auth. */
export function organizationRoutes(db: Database) {
  return new Hono<AppEnv>().get('/', async (c) => {
    const joined = await db
      .select({ id: organization.id, name: organization.name, role: member.role })
      .from(member)
      .innerJoin(organization, eq(member.organizationId, organization.id))
      .where(eq(member.userId, c.var.userId))
      .orderBy(organization.name)
    const ids = joined.map((item) => item.id)
    const managedIds = joined.filter((item) => canManage(item.role)).map((item) => item.id)

    const [members, invitations, links] = await Promise.all([
      db
        .select({
          id: member.id,
          organizationId: member.organizationId,
          userId: member.userId,
          name: user.name,
          email: user.email,
          role: member.role,
        })
        .from(member)
        .innerJoin(user, eq(member.userId, user.id))
        .where(inArray(member.organizationId, ids))
        .orderBy(member.createdAt),
      // Có id lời mời là vào được tổ chức, nên chỉ người quản lý được thấy.
      db
        .select({
          id: invitation.id,
          organizationId: invitation.organizationId,
          email: invitation.email,
          role: invitation.role,
        })
        .from(invitation)
        .where(
          and(
            inArray(invitation.organizationId, managedIds),
            eq(invitation.status, 'pending'),
            gt(invitation.expiresAt, new Date()),
          ),
        )
        .orderBy(invitation.createdAt),
      db
        .select()
        .from(organizationLink)
        .where(
          and(
            inArray(organizationLink.organizationId, managedIds),
            gt(organizationLink.expiresAt, new Date()),
          ),
        ),
    ])

    return c.json(
      joined.map((item) => {
        const link = links.find((row) => row.organizationId === item.id)
        return {
          ...item,
          members: members.filter((row) => row.organizationId === item.id),
          invitations: invitations.filter((row) => row.organizationId === item.id),
          inviteLink: link ? { token: link.token, expiresAt: link.expiresAt } : null,
        }
      }),
    )
  })
}
