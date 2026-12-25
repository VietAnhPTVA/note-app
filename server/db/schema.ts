import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import type { CourseSession, Exam, SkippedLesson } from '../../shared/courses.ts'
import type { Direction, IdeaStatus } from '../../shared/ideas.ts'
import type { LabelColor, Priority, Repeat, Step } from '../../shared/tasks.ts'
import { member, organization, user } from './auth-schema.ts'

export * from './auth-schema.ts'

const bytea = customType<{ data: Uint8Array }>({ dataType: () => 'bytea' })

/**
 * Môn học của riêng từng người. Buổi học lặp hằng tuần từ `startDate` đến `endDate`, giao diện tự
 * tính ra từng ngày. Deadline và lịch thi của môn là việc có `courseId`.
 */
export const course = pgTable(
  'course',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    code: text('code').notNull().default(''),
    teacher: text('teacher').notNull().default(''),
    color: text('color').$type<LabelColor>().notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }).notNull(),
    sessions: jsonb('sessions').$type<CourseSession[]>().notNull().default([]),
    skipped: jsonb('skipped').$type<SkippedLesson[]>().notNull().default([]),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('course_user_id_idx').on(table.userId)],
)

/**
 * Mỗi việc thuộc về đúng một người (việc cá nhân) hoặc một tổ chức (việc chung).
 *
 * Việc có `repeat` là một chuỗi lặp lại: giao diện tự tính các lần lặp, không lưu trước từng ngày.
 * Lần nào được tick, sửa, dời hay xóa riêng thì mới có dòng của nó, trỏ về chuỗi qua `seriesId`.
 */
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
    priority: text('priority').$type<Priority>().notNull().default('normal'),
    /** Id của nhãn có sẵn hoặc của `taskLabel`. */
    label: text('label'),
    /** Môn học, chỉ có ở việc cá nhân. Xóa môn thì việc vẫn còn. */
    courseId: text('course_id').references(() => course.id, { onDelete: 'set null' }),
    /** Có giá trị thì việc này là một kỳ thi. */
    exam: jsonb('exam').$type<Exam>(),
    note: text('note').notNull().default(''),
    steps: jsonb('steps').$type<Step[]>().notNull().default([]),
    repeat: text('repeat').$type<Repeat>(),
    /** Ngày cuối còn lặp, null là lặp mãi. */
    repeatUntil: date('repeat_until', { mode: 'string' }),
    seriesId: text('series_id').references((): AnyPgColumn => task.id, { onDelete: 'set null' }),
    /** Ngày gốc của lần lặp này, giữ nguyên khi dời việc sang ngày khác. */
    seriesDate: date('series_date', { mode: 'string' }),
    /** Lần lặp đã bị xóa riêng. */
    cancelled: boolean('cancelled').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    check('task_one_owner', sql`num_nonnulls(${table.userId}, ${table.organizationId}) = 1`),
    index('task_user_id_idx').on(table.userId),
    index('task_organization_id_idx').on(table.organizationId),
    index('task_assignee_id_idx').on(table.assigneeId),
    index('task_course_id_idx').on(table.courseId),
    uniqueIndex('task_series_date_idx').on(table.seriesId, table.seriesDate),
  ],
)

/** Nhãn tự tạo, thuộc về một người hoặc dùng chung trong một tổ chức. */
export const taskLabel = pgTable(
  'task_label',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    organizationId: text('organization_id').references(() => organization.id, {
      onDelete: 'cascade',
    }),
    name: text('name').notNull(),
    color: text('color').$type<LabelColor>().notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    check('task_label_one_owner', sql`num_nonnulls(${table.userId}, ${table.organizationId}) = 1`),
    uniqueIndex('task_label_user_name_idx').on(table.userId, sql`lower(${table.name})`),
    uniqueIndex('task_label_organization_name_idx').on(
      table.organizationId,
      sql`lower(${table.name})`,
    ),
  ],
)

/** Ghi chú nhanh của mỗi người cho từng ngày. */
export const dayNote = pgTable(
  'day_note',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    content: text('content').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.date] })],
)

/** Ý tưởng của riêng từng người, kèm các hướng triển khai. */
export const idea = pgTable(
  'idea',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    note: text('note').notNull().default(''),
    directions: jsonb('directions').$type<Direction[]>().notNull().default([]),
    status: text('status').$type<IdeaStatus>().notNull().default('new'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('idea_user_id_idx').on(table.userId)],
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
