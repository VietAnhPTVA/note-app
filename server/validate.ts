import { validator } from 'hono/validator'
import { z } from 'zod'

export const idSchema = z.string().min(1).max(64)
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

function isTimeZone(value: string) {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: value }))
  } catch {
    return false
  }
}
export const timeZoneSchema = z.string().max(64).refine(isTimeZone)

/** Kiểm tra body JSON theo schema, sai thì trả 400. */
export const jsonBody = <T extends z.ZodType>(schema: T) =>
  validator('json', (value, c) => {
    const result = schema.safeParse(value)
    if (!result.success) {
      return c.json({ message: 'Dữ liệu chưa hợp lệ', issues: result.error.issues }, 400)
    }
    return result.data
  })

/** Như `jsonBody`, cho form có kèm file. */
export const formBody = <T extends z.ZodType>(schema: T) =>
  validator('form', (value, c) => {
    const result = schema.safeParse(value)
    if (!result.success) {
      return c.json({ message: 'Dữ liệu chưa hợp lệ', issues: result.error.issues }, 400)
    }
    return result.data
  })
