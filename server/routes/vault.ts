import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { vault, vaultItem } from '../db/schema.ts'
import {
  sendFile,
  thumbnailSchema,
  tooLarge,
  uploadLimit,
  type StorageLimits,
} from '../storage.ts'
import { growthBytes, rowBytes, type Quota } from '../quota.ts'
import { formBody, idSchema, jsonBody } from '../validate.ts'

const wrappedKeySchema = z.string().min(1).max(500)
const dataSchema = z.string().min(1).max(50_000)

const createVaultSchema = z.object({ passwordKey: wrappedKeySchema, recoveryKey: wrappedKeySchema })
const updateVaultSchema = createVaultSchema.pick({ passwordKey: true })
const createItemSchema = z.object({ id: idSchema, data: dataSchema })
const updateItemSchema = createItemSchema.pick({ data: true })
const createFileSchema = createItemSchema.extend({
  content: z.instanceof(File),
  thumbnail: thumbnailSchema,
})

const vaultColumns = { passwordKey: vault.passwordKey, recoveryKey: vault.recoveryKey }
const itemColumns = { id: vaultItem.id, data: vaultItem.data }

/** Máy chủ chỉ cất và trả dữ liệu đã mã hóa, không có khóa để đọc. */
export function vaultRoutes(db: Database, limits: StorageLimits, quota: Quota) {
  const isOwn = (id: string, userId: string) =>
    and(eq(vaultItem.id, id), eq(vaultItem.userId, userId))

  const hasVault = async (userId: string) =>
    (await db.select(vaultColumns).from(vault).where(eq(vault.userId, userId))).length > 0

  const insertItem = async (item: typeof vaultItem.$inferInsert) => {
    const [created] = await db
      .insert(vaultItem)
      .values(item)
      .onConflictDoNothing()
      .returning(itemColumns)
    return created
  }

  return new Hono<AppEnv>()
    .get('/', async (c) => {
      const [own] = await db.select(vaultColumns).from(vault).where(eq(vault.userId, c.var.userId))
      return c.json(own ?? null)
    })
    .post('/', jsonBody(createVaultSchema), async (c) => {
      const [created] = await db
        .insert(vault)
        .values({ ...c.req.valid('json'), userId: c.var.userId })
        .onConflictDoNothing()
        .returning(vaultColumns)
      return created ? c.json(created, 201) : c.json({ message: 'Bạn đã có kho rồi' }, 409)
    })
    .patch('/', jsonBody(updateVaultSchema), async (c) => {
      const [updated] = await db
        .update(vault)
        .set(c.req.valid('json'))
        .where(eq(vault.userId, c.var.userId))
        .returning(vaultColumns)
      return updated ? c.json(updated) : c.json({ message: 'Bạn chưa có kho' }, 404)
    })
    .delete('/', async (c) => {
      await db.delete(vault).where(eq(vault.userId, c.var.userId))
      return c.body(null, 204)
    })
    .get('/items', async (c) =>
      c.json(
        await db
          .select(itemColumns)
          .from(vaultItem)
          .where(eq(vaultItem.userId, c.var.userId))
          .orderBy(vaultItem.createdAt),
      ),
    )
    .post('/items', jsonBody(createItemSchema), async (c) => {
      const { userId } = c.var
      if (!(await hasVault(userId))) return c.json({ message: 'Bạn chưa có kho' }, 404)
      const item = c.req.valid('json')
      await quota.requireRoom({ userId }, rowBytes(item), 'new')
      const created = await insertItem({ ...item, userId })
      return created ? c.json(created, 201) : c.json({ message: 'Mục này đã có' }, 409)
    })
    .post('/files', uploadLimit(limits), formBody(createFileSchema), async (c) => {
      const { userId } = c.var
      const { id, data, content, thumbnail } = c.req.valid('form')
      if (content.size > limits.fileBytes) return tooLarge(c)
      if (!(await hasVault(userId))) return c.json({ message: 'Bạn chưa có kho' }, 404)

      const bytes = content.size + (thumbnail?.size ?? 0) + rowBytes({ data })
      await quota.requireRoom({ userId }, bytes, 'file')

      const created = await insertItem({
        id,
        data,
        userId,
        content: await content.bytes(),
        thumbnail: await thumbnail?.bytes(),
      })
      return created ? c.json(created, 201) : c.json({ message: 'Mục này đã có' }, 409)
    })
    .patch('/items/:id', jsonBody(updateItemSchema), async (c) => {
      const changes = c.req.valid('json')
      const { userId } = c.var
      const isTarget = isOwn(c.req.param('id'), userId)
      const [current] = await db.select(itemColumns).from(vaultItem).where(isTarget)
      if (!current) return c.json({ message: 'Không tìm thấy mục này' }, 404)
      await quota.requireRoom({ userId }, growthBytes(current, changes), 'edit')
      const [updated] = await db
        .update(vaultItem)
        .set(changes)
        .where(isTarget)
        .returning(itemColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy mục này' }, 404)
    })
    .get('/items/:id/content', async (c) => {
      const [found] = await db
        .select({ content: vaultItem.content })
        .from(vaultItem)
        .where(isOwn(c.req.param('id'), c.var.userId))
      return found?.content
        ? sendFile(c, found.content)
        : c.json({ message: 'Không tìm thấy tài liệu' }, 404)
    })
    .get('/items/:id/thumbnail', async (c) => {
      const [found] = await db
        .select({ thumbnail: vaultItem.thumbnail })
        .from(vaultItem)
        .where(isOwn(c.req.param('id'), c.var.userId))
      return found?.thumbnail
        ? sendFile(c, found.thumbnail)
        : c.json({ message: 'Không có ảnh thu nhỏ' }, 404)
    })
    .delete('/items/:id', async (c) => {
      await db.delete(vaultItem).where(isOwn(c.req.param('id'), c.var.userId))
      return c.body(null, 204)
    })
}
