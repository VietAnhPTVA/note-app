import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { member, organization, user } from './auth-schema.ts'

export * from './auth-schema.ts'

const bytea = customType<{ data: Uint8Array }>({ dataType: () => 'bytea' })

/** Mỗi việc thuộc về đúng một người (việc cá nhân) hoặc một tổ chức (việc chung). */
export const task = pgTable(
  'task',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    organizationId: text('organization_id').references(() => organization.id, {
      onDelete: 'cascade',
    }),
    // Trỏ tới member chứ không phải user, để thành viên rời tổ chức thì việc tự về "chưa giao".
    assigneeId: text('assignee_id').references(() => member.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    time: text('time'),
    done: boolean('done').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    check('task_one_owner', sql`num_nonnulls(${table.userId}, ${table.organizationId}) = 1`),
    index('task_user_id_idx').on(table.userId),
    index('task_organization_id_idx').on(table.organizationId),
    index('task_assignee_id_idx').on(table.assigneeId),
  ],
)

export const reminderSlot = pgTable(
  'reminder_slot',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    time: text('time').notNull(),
    days: integer('days').array().notNull(),
    enabled: boolean('enabled').notNull().default(true),
  },
  (table) => [index('reminder_slot_user_id_idx').on(table.userId)],
)

/**
 * Kho riêng của mỗi người. Khóa dữ liệu được bọc hai lần, bằng mật khẩu chính và bằng mã khôi phục.
 * Cả hai chỉ có trong trình duyệt nên máy chủ không mở được kho.
 */
export const vault = pgTable('vault', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  passwordKey: text('password_key').notNull(),
  recoveryKey: text('recovery_key').notNull(),
})

/** Một tài khoản hoặc một tài liệu, đã mã hóa từ trình duyệt. */
export const vaultItem = pgTable(
  'vault_item',
  {
    id: text('id').primaryKey(),
    // Trỏ tới vault để xóa kho là xóa hết mục bên trong.
    userId: text('user_id')
      .notNull()
      .references(() => vault.userId, { onDelete: 'cascade' }),
    data: text('data').notNull(),
    /** Nội dung file, chỉ có ở tài liệu. */
    content: bytea('content'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('vault_item_user_id_idx').on(table.userId)],
)

/** Tài liệu chung của tổ chức. Không mã hóa đầu cuối, quyền xem do máy chủ kiểm tra. */
export const organizationFile = pgTable(
  'organization_file',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    // Người tải lên xóa tài khoản thì file vẫn ở lại với tổ chức.
    uploaderId: text('uploader_id').references(() => user.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    content: bytea('content').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('organization_file_organization_id_idx').on(table.organizationId)],
)
