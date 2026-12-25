import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  getTemplateTasks,
  GROUP_TEMPLATE_IDS,
  GROUP_TEMPLATES,
  INVITE_TASK,
  type TemplateDate,
} from '../../shared/group-templates.ts'
import { fromKey, shiftDays } from '../../src/lib/date.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { member, organization, task, taskLabel } from '../db/schema.ts'
import { idSchema, jsonBody } from '../validate.ts'
import { canManage } from './organizations.ts'

const createSchema = z.object({
  organizationId: idSchema,
  template: z.enum(GROUP_TEMPLATE_IDS),
  /** Hôm nay theo máy người dùng, vì máy chủ chạy múi giờ khác. */
  today: z.iso.date(),
})

function toDate(date: TemplateDate, today: string) {
  if ('inDays' in date) return shiftDays(today, date.inDays)
  const matches = (day: Date) =>
    'nextWeekday' in date
      ? day.getDay() === date.nextWeekday
      : day.getDate() === date.nextMonthDay
  let key = today
  while (!matches(fromKey(key))) key = shiftDays(key, 1)
  return key
}

/** Thêm nhãn và việc mẫu vào tổ chức vừa tạo. */
export function organizationTemplateRoutes(db: Database) {
  return new Hono<AppEnv>().post('/', jsonBody(createSchema), async (c) => {
    const { organizationId, template, today } = c.req.valid('json')
    const [self] = await db
      .select({ id: member.id, role: member.role })
      .from(member)
      .where(and(eq(member.organizationId, organizationId), eq(member.userId, c.var.userId)))
    if (!self || !canManage(self.role)) {
      return c.json({ message: 'Chỉ người quản lý nhóm mới thêm được mẫu' }, 403)
    }

    await db.transaction(async (tx) => {
      // Khóa tổ chức rồi mới kiểm tra, để gửi lại vì rớt mạng không thành hai bộ việc mẫu.
      await tx
        .select({ id: organization.id })
        .from(organization)
        .where(eq(organization.id, organizationId))
        .for('update')
      const existing = await Promise.all([
        tx.$count(task, eq(task.organizationId, organizationId)),
        tx.$count(taskLabel, eq(taskLabel.organizationId, organizationId)),
      ])
      if (existing.some((total) => total > 0)) return

      // Danh sách xếp theo `createdAt`, nên mỗi dòng cách nhau 1 ms để giữ thứ tự của mẫu.
      const start = Date.now()
      const createdAt = (index: number) => new Date(start + index)
      const labels = GROUP_TEMPLATES[template].labels.map((label, index) => ({
        ...label,
        id: randomUUID(),
        organizationId,
        createdAt: createdAt(index),
      }))
      const labelIds = new Map(labels.map((label) => [label.name, label.id]))
      await tx.insert(taskLabel).values(labels)
      await tx.insert(task).values(
        getTemplateTasks(template).map((item, index) => ({
          ...item,
          id: randomUUID(),
          organizationId,
          assigneeId: item === INVITE_TASK ? self.id : null,
          date: toDate(item.date, today),
          label: labelIds.get(item.label ?? '') ?? null,
          steps: item.steps?.map((title) => ({ id: randomUUID(), title, done: false })),
          createdAt: createdAt(index),
        })),
      )
    })
    return c.body(null, 204)
  })
}
