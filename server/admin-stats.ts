import { TZDate } from '@date-fns/tz'
import { and, count, countDistinct, desc, eq, gt, gte, inArray, max, min, ne, sql } from 'drizzle-orm'
import {
  STATS_DAYS,
  STATS_TIME_ZONE,
  USERS_PER_PAGE,
  type AdminStats,
  type AdminUserPage,
} from '../shared/admin.ts'
import { shiftDays, toKey } from '../src/lib/date.ts'
import { createTextFilter } from '../src/lib/text.ts'
import type { Database } from './db/client.ts'
import { appVisit, pushSubscription, session, user } from './db/schema.ts'

const RETENTION_DAYS = [3, 7]

export const getStatsDay = (now: Date) => toKey(new TZDate(now, STATS_TIME_ZONE))

/** Database lưu giờ UTC. */
const registeredOn = sql<string>`((${user.createdAt} at time zone 'UTC') at time zone ${sql.raw(`'${STATS_TIME_ZONE}'`)})::date`

export async function getAdminStats(db: Database, adminId: string, now: Date): Promise<AdminStats> {
  const today = getStatsDay(now)
  const weekStart = shiftDays(today, -6)
  const firstDay = shiftDays(today, 1 - STATS_DAYS)
  const isUser = ne(user.id, adminId)
  const isVisit = ne(appVisit.userId, adminId)

  // Tính cả lượt của admin, vì đây là lúc bắt đầu ghi chứ không phải lúc có người dùng đầu tiên.
  const [{ since }] = await db.select({ since: min(appVisit.date) }).from(appVisit)

  // Ai đăng ký trước khi bắt đầu ghi thì không biết đã quay lại hay chưa, nên không tính.
  const getRetention = async (after: number) => {
    const [row] = await db
      .select({
        total: count(),
        returned: sql`count(*) filter (where exists (
          select 1 from ${appVisit}
          where ${appVisit.userId} = ${user.id} and ${appVisit.date} >= ${registeredOn} + ${after}::int
        ))`.mapWith(Number),
      })
      .from(user)
      .where(
        and(
          isUser,
          sql`${registeredOn} >= ${since}::date`,
          sql`${registeredOn} <= ${shiftDays(today, -after)}::date`,
        ),
      )
    return { after, ...row }
  }

  const [[accounts], registered, [visitors], visits, [devices], retention] = await Promise.all([
    db
      .select({
        total: count(),
        thisWeek: sql`count(*) filter (where ${registeredOn} >= ${weekStart}::date)`.mapWith(Number),
      })
      .from(user)
      .where(isUser),
    db
      .select({ date: sql<string>`${registeredOn}::text`, amount: count() })
      .from(user)
      .where(and(isUser, sql`${registeredOn} >= ${firstDay}::date`))
      .groupBy(sql`1`),
    db
      .select({
        total: countDistinct(appVisit.userId),
        thisWeek: sql`count(distinct ${appVisit.userId}) filter (where ${appVisit.date} >= ${weekStart}::date)`.mapWith(Number),
        installed: sql`count(distinct ${appVisit.userId}) filter (where ${appVisit.installed})`.mapWith(Number),
      })
      .from(appVisit)
      .where(isVisit),
    db
      .select({ date: appVisit.date, amount: count() })
      .from(appVisit)
      .where(and(isVisit, gte(appVisit.date, firstDay)))
      .groupBy(appVisit.date),
    db
      .select({ users: countDistinct(session.userId) })
      .from(pushSubscription)
      .innerJoin(session, eq(session.id, pushSubscription.sessionId))
      .where(and(ne(session.userId, adminId), gt(session.expiresAt, now))),
    Promise.all(RETENTION_DAYS.map(getRetention)),
  ])

  const amountOn = (rows: { date: string; amount: number }[], date: string) =>
    rows.find((row) => row.date === date)?.amount ?? 0

  return {
    accounts: accounts.total,
    registeredThisWeek: accounts.thisWeek,
    openedToday: amountOn(visits, today),
    openedThisWeek: visitors.thisWeek,
    opened: visitors.total,
    installed: visitors.installed,
    notified: devices.users,
    retention,
    days: Array.from({ length: STATS_DAYS }, (_, index) => {
      const date = shiftDays(firstDay, index)
      return { date, opened: amountOn(visits, date), registered: amountOn(registered, date) }
    }),
    since,
  }
}

/** Người mới đăng ký đứng trước. Tìm theo tên hoặc email, gõ không dấu cũng được. */
export async function getUserPage(
  db: Database,
  adminId: string,
  search: string,
  page: number,
): Promise<AdminUserPage> {
  const users = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      registeredOn: sql<string>`${registeredOn}::text`,
    })
    .from(user)
    .where(ne(user.id, adminId))
    .orderBy(desc(user.createdAt), user.id)
  // Lọc ở đây thay vì trong SQL, vì Postgres cần thêm extension mới bỏ dấu tiếng Việt được.
  const matches = createTextFilter(search)
  const found = users.filter(({ name, email }) => matches([name, email]))
  const shown = found.slice(page * USERS_PER_PAGE, (page + 1) * USERS_PER_PAGE)

  const visits = await db
    .select({ userId: appVisit.userId, date: max(appVisit.date) })
    .from(appVisit)
    .where(
      inArray(
        appVisit.userId,
        shown.map(({ id }) => id),
      ),
    )
    .groupBy(appVisit.userId)
  const lastOpened = new Map(visits.map(({ userId, date }) => [userId, date]))
  return {
    users: shown.map((item) => ({ ...item, lastOpenedOn: lastOpened.get(item.id) ?? null })),
    total: found.length,
  }
}
