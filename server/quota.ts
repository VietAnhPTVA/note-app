import { eq, sql, type AnyColumn, type SQL } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { HTTPException } from 'hono/http-exception'
import type { StorageUsage } from '../shared/limits.ts'
import type { Database } from './db/client.ts'
import {
  course,
  dayNote,
  focusSession,
  googleEvent,
  idea,
  organization,
  organizationFile,
  reminderSlot,
  reminderSnooze,
  storageLimit,
  task,
  taskLabel,
  user,
  vaultItem,
} from './db/schema.ts'
import { DEFAULT_LIMITS, type StorageLimits } from './storage.ts'

export type StorageOwner = { userId: string } | { organizationId: string }

const MB = 1024 * 1024
/** Phần Postgres dùng thêm cho mỗi dòng: đầu dòng và các index. */
const ROW_BYTES = 300
/** Thay đổi nhỏ như dời ngày, tick thì luôn cho lưu. */
const SMALL_CHANGE_BYTES = 100
/**
 * Được dùng quá mức giới hạn chừng này. File đầy trước thì vẫn thêm được việc, và hết chỗ thêm việc
 * thì vẫn sửa, tick được việc đang có.
 */
const EXTRA_BYTES = { file: 0, new: 2 * MB, edit: 3 * MB }

export class StorageFullError extends HTTPException {
  constructor(owner: StorageOwner, limitBytes: number, freeBytes: number) {
    const name = 'userId' in owner ? 'Tài khoản' : 'Nhóm'
    const limit = `${Math.round(limitBytes / MB)} MB`
    // Làm tròn xuống, để không báo còn đủ chỗ cho file vừa bị từ chối.
    const free = Math.floor((freeBytes / MB) * 10) / 10
    const status =
      free > 0
        ? `${name} chỉ còn trống ${free.toLocaleString('vi-VN')} MB trên ${limit}`
        : `${name} đã dùng hết ${limit}`
    const message = `${status}. Bạn xóa bớt file hoặc dữ liệu cũ rồi thử lại.`
    super(413, { message, res: Response.json({ message }, { status: 413 }) })
  }
}

const sizeOf = (value: unknown) =>
  Buffer.byteLength(typeof value === 'string' ? value : (JSON.stringify(value) ?? ''))

export const rowBytes = (row: object) => ROW_BYTES + sizeOf(row)

/** Dòng đang có sẽ to thêm bao nhiêu khi nhận `changes`, số âm là nhỏ đi. */
export const growthBytes = <T extends object>(current: T, changes: Partial<T>) =>
  Object.entries(changes).reduce(
    (sum, [key, value]) => sum + sizeOf(value) - sizeOf(current[key as keyof T]),
    0,
  )

/** Dung lượng đã dùng và giới hạn của từng tài khoản, từng tổ chức. */
export function createQuota(db: Database, limits: StorageLimits = DEFAULT_LIMITS) {
  const sumRows = (table: PgTable, condition: SQL) =>
    db
      .select({ bytes: sql`coalesce(sum(octet_length(${table}::text) + ${ROW_BYTES}), 0)` })
      .from(table)
      .where(condition)
  const sumColumn = (table: PgTable, column: AnyColumn, condition: SQL, extra = 0) =>
    db
      .select({ bytes: sql`coalesce(sum(coalesce(octet_length(${column}), 0) + ${extra}), 0)` })
      .from(table)
      .where(condition)
  const add = (queries: ReturnType<typeof sumRows>[]) =>
    sql.join(queries.map((query) => sql`(${query})`), sql` + `).mapWith(Number)

  const accountUsage = async (userId: string): Promise<StorageUsage> => {
    const ownItems = eq(vaultItem.userId, userId)
    const [found] = await db
      .select({
        limitMb: storageLimit.megabytes,
        fileBytes: add([
          sumColumn(vaultItem, vaultItem.content, ownItems),
          sumColumn(vaultItem, vaultItem.thumbnail, ownItems),
        ]),
        dataBytes: add([
          sumColumn(vaultItem, vaultItem.data, ownItems, ROW_BYTES),
          ...[
            task,
            taskLabel,
            course,
            dayNote,
            idea,
            focusSession,
            reminderSlot,
            reminderSnooze,
            googleEvent,
          ].map((table) => sumRows(table, eq(table.userId, userId))),
        ]),
      })
      .from(user)
      .leftJoin(storageLimit, eq(storageLimit.userId, user.id))
      .where(eq(user.id, userId))
    const { limitMb, fileBytes, dataBytes } = found
    return { limitBytes: limitMb === null ? limits.accountBytes : limitMb * MB, fileBytes, dataBytes }
  }

  const organizationUsage = async (organizationId: string): Promise<StorageUsage> => {
    const ownFiles = eq(organizationFile.organizationId, organizationId)
    const [found] = await db
      .select({
        fileBytes: add([
          sumColumn(organizationFile, organizationFile.content, ownFiles),
          sumColumn(organizationFile, organizationFile.thumbnail, ownFiles),
        ]),
        dataBytes: add([
          sumColumn(organizationFile, organizationFile.name, ownFiles, ROW_BYTES),
          ...[task, taskLabel].map((table) =>
            sumRows(table, eq(table.organizationId, organizationId)),
          ),
        ]),
      })
      .from(organization)
      .where(eq(organization.id, organizationId))
    return { limitBytes: limits.organizationBytes, ...found }
  }

  const getUsage = (owner: StorageOwner) =>
    'userId' in owner ? accountUsage(owner.userId) : organizationUsage(owner.organizationId)

  return {
    getUsage,

    /** Ném lỗi 413 nếu lưu thêm `bytes` là quá giới hạn. Dữ liệu đã có không bao giờ bị đụng tới. */
    requireRoom: async (owner: StorageOwner, bytes: number, kind: keyof typeof EXTRA_BYTES) => {
      if (bytes <= SMALL_CHANGE_BYTES) return
      const { limitBytes, fileBytes, dataBytes } = await getUsage(owner)
      const freeBytes = limitBytes - fileBytes - dataBytes
      if (bytes > freeBytes + EXTRA_BYTES[kind]) {
        throw new StorageFullError(owner, limitBytes, freeBytes)
      }
    },
  }
}

export type Quota = ReturnType<typeof createQuota>
