import { and, desc, eq, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { member, organizationFile, user } from '../db/schema.ts'
import {
  byteLength,
  rejectUpload,
  sendFile,
  thumbnailSchema,
  totalBytes,
  uploadLimit,
  type StorageLimits,
} from '../storage.ts'
import { formBody, idSchema } from '../validate.ts'
import { canManage } from './organizations.ts'

const createSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  name: z.string().trim().min(1).max(255),
  content: z.instanceof(File),
  thumbnail: thumbnailSchema,
})

/** Thành viên xem, tải lên, tải xuống. Chỉ người tải lên hoặc người quản lý mới xóa được. */
export function organizationFileRoutes(db: Database, limits: StorageLimits) {
  const isMember = (userId: string) =>
    and(eq(member.organizationId, organizationFile.organizationId), eq(member.userId, userId))

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select({
            id: organizationFile.id,
            organizationId: organizationFile.organizationId,
            uploaderId: organizationFile.uploaderId,
            uploaderName: user.name,
            name: organizationFile.name,
            size: byteLength(organizationFile.content),
            hasThumbnail: sql<boolean>`${organizationFile.thumbnail} is not null`,
            createdAt: organizationFile.createdAt,
          })
          .from(organizationFile)
          .innerJoin(member, isMember(c.var.userId))
          .leftJoin(user, eq(user.id, organizationFile.uploaderId))
          .orderBy(desc(organizationFile.createdAt)),
      ),
    )
    .post('/', uploadLimit(limits), formBody(createSchema), async (c) => {
      const { id, organizationId, name, content, thumbnail } = c.req.valid('form')
      const { userId } = c.var

      const [membership] = await db
        .select({ id: member.id })
        .from(member)
        .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
      if (!membership) return c.json({ message: 'Bạn không thuộc nhóm này' }, 403)

      const [{ used }] = await db
        .select({ used: totalBytes(organizationFile.content) })
        .from(organizationFile)
        .where(eq(organizationFile.organizationId, organizationId))
      const rejected = rejectUpload(c, content, used, limits)
      if (rejected) return rejected

      const [created] = await db
        .insert(organizationFile)
        .values({
          id,
          organizationId,
          name,
          uploaderId: userId,
          content: await content.bytes(),
          thumbnail: await thumbnail?.bytes(),
        })
        .onConflictDoNothing()
        .returning({ id: organizationFile.id })
      return created ? c.json(created, 201) : c.json({ message: 'File này đã có' }, 409)
    })
    .get('/:id/content', async (c) => {
      const [file] = await db
        .select({ name: organizationFile.name, content: organizationFile.content })
        .from(organizationFile)
        .innerJoin(member, isMember(c.var.userId))
        .where(eq(organizationFile.id, c.req.param('id')))
      return file
        ? sendFile(c, file.content, file.name)
        : c.json({ message: 'Không tìm thấy file' }, 404)
    })
    .get('/:id/thumbnail', async (c) => {
      const [file] = await db
        .select({ thumbnail: organizationFile.thumbnail })
        .from(organizationFile)
        .innerJoin(member, isMember(c.var.userId))
        .where(eq(organizationFile.id, c.req.param('id')))
      return file?.thumbnail
        ? sendFile(c, file.thumbnail)
        : c.json({ message: 'Không có ảnh thu nhỏ' }, 404)
    })
    .delete('/:id', async (c) => {
      const isTarget = eq(organizationFile.id, c.req.param('id'))
      const [file] = await db
        .select({ uploaderId: organizationFile.uploaderId, role: member.role })
        .from(organizationFile)
        .innerJoin(member, isMember(c.var.userId))
        .where(isTarget)
      if (!file) return c.body(null, 204)
      if (file.uploaderId !== c.var.userId && !canManage(file.role)) {
        return c.json({ message: 'Chỉ người tải lên hoặc quản trị viên xóa được file này' }, 403)
      }
      await db.delete(organizationFile).where(isTarget)
      return c.body(null, 204)
    })
}
