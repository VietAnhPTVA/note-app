import { sql } from 'drizzle-orm'
import { boolean, check, date, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { member, organization, user } from './auth-schema.ts'

export * from './auth-schema.ts'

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
