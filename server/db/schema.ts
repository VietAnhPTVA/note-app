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
import type { SyncError } from '../../shared/google-calendar.ts'
import type { CourseSession, Exam, SkippedLesson } from '../../shared/courses.ts'
import type { Direction, IdeaStatus } from '../../shared/ideas.ts'
import { PHASES } from '../../shared/pomodoro.ts'
import { DEFAULT_REVIEW_TIME, type LeadMinutes, type TaskLead } from '../../shared/reminders.ts'
import type { LabelColor, Priority, Repeat, Step } from '../../shared/tasks.ts'
import type { LocalFields, SyncedFields } from '../google/event.ts'
import { member, organization, session, user } from './auth-schema.ts'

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
    /** Mức nhắc riêng của việc, null là theo mức chung của mỗi người. */
    leadMinutes: integer('lead_minutes').$type<TaskLead>(),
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
    /** Lúc tick xong. Việc xong từ trước khi có cột này thì không biết, để null. */
    completedAt: timestamp('completed_at'),
    /** Số lần bị dời sang ngày muộn hơn. */
    postponedCount: integer('postponed_count').notNull().default(0),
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

/** Link mời chung, mỗi tổ chức có tối đa một. Ai có `token` cũng vào được cho tới khi hết hạn. */
export const organizationLink = pgTable('organization_link', {
  organizationId: text('organization_id')
    .primaryKey()
    .references(() => organization.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
})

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

/** Cách nhắc của mỗi người. Chưa có dòng nào thì dùng `DEFAULT_PREFERENCES`. */
export const reminderPreference = pgTable('reminder_preference', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  /** null là không báo theo giờ của từng việc. */
  leadMinutes: integer('lead_minutes').$type<LeadMinutes>(),
  dayBefore: boolean('day_before').notNull(),
  /** null là tắt nhắc dọn dẹp công việc cuối ngày. */
  reviewTime: text('review_time').default(DEFAULT_REVIEW_TIME),
})

/**
 * Lời nhắc của một việc được hẹn lại, mỗi người mỗi việc tối đa một. Việc đổi ngày giờ thì lời nhắc
 * này thôi áp dụng, nên giữ lại ngày giờ lúc hoãn để so.
 */
export const reminderSnooze = pgTable(
  'reminder_snooze',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Không có khóa ngoại, vì lần lặp chưa tick, chưa sửa thì chưa có dòng trong `task`. */
    taskId: text('task_id').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    time: text('time').notNull(),
    remindAt: timestamp('remind_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.taskId] })],
)

/**
 * Trình duyệt đã bật nhắc việc qua Web Push. Gắn với phiên đăng nhập, nên đăng xuất hay đổi mật khẩu
 * là thiết bị đó thôi nhận tên việc.
 */
export const pushSubscription = pgTable('push_subscription', {
  sessionId: text('session_id')
    .primaryKey()
    .references(() => session.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  /** Múi giờ của thiết bị, ví dụ Asia/Ho_Chi_Minh, vì khung giờ nhắc lưu theo giờ địa phương. */
  timeZone: text('time_zone').notNull(),
  /** Đã xét các khung giờ tới lúc này, để máy chủ chạy lại thì không nhắc trùng, không bỏ sót. */
  checkedAt: timestamp('checked_at').notNull().defaultNow(),
})

/** Lời nhắc đã gửi tới từng thiết bị, để máy chủ khởi động lại hay chạy hai bản cùng lúc vẫn không gửi trùng. */
export const sentReminder = pgTable(
  'sent_reminder',
  {
    sessionId: text('session_id')
      .notNull()
      .references(() => pushSubscription.sessionId, { onDelete: 'cascade' }),
    tag: text('tag').notNull(),
    sentAt: timestamp('sent_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.sessionId, table.tag] })],
)

/** Chặng Pomodoro đang chạy trên từng thiết bị, để báo hết giờ khi đã khóa máy. Dừng hoặc báo xong thì xóa. */
export const pomodoroAlarm = pgTable('pomodoro_alarm', {
  sessionId: text('session_id')
    .primaryKey()
    .references(() => pushSubscription.sessionId, { onDelete: 'cascade' }),
  phase: text('phase', { enum: PHASES }).notNull(),
  endsAt: timestamp('ends_at').notNull(),
})

/** Thời gian tập trung đã làm. `taskId` không có khóa ngoại, vì xóa việc thì lịch sử vẫn còn. */
export const focusSession = pgTable(
  'focus_session',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    taskId: text('task_id'),
    title: text('title'),
    date: date('date', { mode: 'string' }).notNull(),
    endedAt: timestamp('ended_at').notNull(),
    minutes: integer('minutes').notNull(),
    completed: boolean('completed').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('focus_session_user_date_idx').on(table.userId, table.date),
  ],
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
    /** Ảnh thu nhỏ, cũng đã mã hóa. */
    thumbnail: bytea('thumbnail'),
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
    /** Chỉ có ở file ảnh mà trình duyệt của người tải lên đọc được. */
    thumbnail: bytea('thumbnail'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('organization_file_organization_id_idx').on(table.organizationId)],
)

/** Mỗi người một dòng cho mỗi ngày có mở app, để đếm ở trang thống kê của admin. */
export const appVisit = pgTable(
  'app_visit',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Theo giờ Việt Nam. */
    date: date('date', { mode: 'string' }).notNull(),
    /** Trong ngày có lần nào mở từ màn hình chính không. */
    installed: boolean('installed').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.date] }),
    index('app_visit_date_idx').on(table.date),
  ],
)

/** Dung lượng riêng của vài tài khoản. Không có dòng ở đây thì dùng `ACCOUNT_BYTES`. */
export const storageLimit = pgTable('storage_limit', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  megabytes: integer('megabytes').notNull(),
})

/** Kết nối Google Calendar của mỗi người. Ngắt kết nối thì chỉ bỏ token, để nối lại dùng tiếp lịch cũ. */
export const googleCalendar = pgTable('google_calendar', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  googleId: text('google_id').notNull(),
  email: text('email').notNull(),
  /** Đã mã hóa. Null là chưa kết nối. */
  refreshToken: text('refresh_token'),
  /** Lịch "BusyBamboo" mà app tạo ra, app chỉ đọc và sửa trong lịch này. */
  calendarId: text('calendar_id').notNull(),
  timeZone: text('time_zone').notNull(),
  /** Việc cũ hơn ngày này thì không đưa lên Google. */
  since: date('since', { mode: 'string' }).notNull(),
  syncToken: text('sync_token'),
  syncedAt: timestamp('synced_at'),
  error: text('error').$type<SyncError>(),
})

/** Nối một việc với một sự kiện, kèm trạng thái hai bên ở lần đồng bộ trước để biết bên nào vừa đổi. */
export const googleEvent = pgTable(
  'google_event',
  {
    userId: text('user_id')
      .notNull()
      .references(() => googleCalendar.userId, { onDelete: 'cascade' }),
    eventId: text('event_id').notNull(),
    // Không đặt khóa ngoại: việc bị xóa mà dòng này còn thì mới biết để xóa sự kiện.
    // Null là sự kiện có kiểu lặp lại mà app chưa có, nên chưa thành việc.
    taskId: text('task_id'),
    /** Độ dài sự kiện. App không có giờ kết thúc nên giữ lại độ dài đặt ở Google. */
    minutes: integer('minutes').notNull(),
    local: jsonb('local').$type<LocalFields>().notNull(),
    remote: jsonb('remote').$type<SyncedFields>().notNull(),
    /** Kiểu lặp lại ở Google không có trong app. */
    unsupported: boolean('unsupported').notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.eventId] }),
    uniqueIndex('google_event_task_id_idx').on(table.userId, table.taskId),
  ],
)
