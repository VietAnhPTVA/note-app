import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres'
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator'
import { Pool } from 'pg'
import * as schema from './schema.ts'

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>

/** Gói miễn phí của Aiven chỉ cho 20 kết nối, và lúc deploy có hai máy chủ chạy cùng lúc. */
const MAX_CONNECTIONS = 5

const migrationsFolder = fileURLToPath(new URL('./migrations', import.meta.url))

/** Postgres chạy ngay trong Node, không cần cài. Bỏ trống `dataDir` thì chỉ giữ trong bộ nhớ. */
export async function openLocalDatabase(dataDir?: string) {
  if (dataDir) mkdirSync(dataDir, { recursive: true })
  const db = drizzlePglite(new PGlite(dataDir), { schema })
  await migratePglite(db, { migrationsFolder })
  return { db: db as Database, close: () => db.$client.close() }
}

/** Ô nhập biến môi trường có thể làm mất dấu xuống dòng của chứng chỉ, nên dựng lại cho đúng dạng PEM. */
const toPem = (ca: string) => {
  const body = ca.replace(/-----(BEGIN|END) CERTIFICATE-----|\s/g, '')
  return `-----BEGIN CERTIFICATE-----\n${body.match(/.{1,64}/g)?.join('\n')}\n-----END CERTIFICATE-----\n`
}

/** `ca` là chứng chỉ riêng của nhà cung cấp, cần khi chứng chỉ của họ không do tổ chức công khai cấp. */
export async function openDatabase(url: string, ca?: string) {
  const connection = new URL(url)
  // `sslmode` trong địa chỉ ghi đè tùy chọn `ssl`, làm mất chứng chỉ vừa truyền vào.
  if (ca) connection.searchParams.delete('sslmode')
  const pool = new Pool({
    connectionString: connection.href,
    max: MAX_CONNECTIONS,
    ...(ca && { ssl: { ca: toPem(ca) } }),
  })
  // Không bắt lỗi này thì database khởi động lại sẽ làm sập cả máy chủ. Lần truy vấn sau tự kết nối lại.
  pool.on('error', (error) => console.error('Mất kết nối database:', error.message))
  const db = drizzlePg(pool, { schema })
  await migratePg(db, { migrationsFolder })
  return { db: db as Database, close: () => pool.end() }
}
