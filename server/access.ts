import { and, eq, inArray, or } from 'drizzle-orm'
import type { Database } from './db/client.ts'
import { member, type task, type taskLabel } from './db/schema.ts'

/** Dòng của chính người này, hoặc của tổ chức mà họ là thành viên. */
export const isVisibleTo = (db: Database, table: typeof task | typeof taskLabel, userId: string) =>
  or(
    eq(table.userId, userId),
    inArray(
      table.organizationId,
      db.select({ id: member.organizationId }).from(member).where(eq(member.userId, userId)),
    ),
  )

/** Tổ chức có thành viên khớp với `condition` hay không. */
export async function hasMember(
  db: Database,
  organizationId: string,
  condition: ReturnType<typeof eq>,
) {
  const rows = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.organizationId, organizationId), condition))
  return rows.length > 0
}
