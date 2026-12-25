import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres'
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator'
import * as schema from './schema.ts'

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>

const migrationsFolder = fileURLToPath(new URL('./migrations', import.meta.url))

/** Postgres chạy ngay trong Node, không cần cài. Bỏ trống `dataDir` thì chỉ giữ trong bộ nhớ. */
export async function openLocalDatabase(dataDir?: string) {
  if (dataDir) mkdirSync(dataDir, { recursive: true })
  const db = drizzlePglite(new PGlite(dataDir), { schema })
  await migratePglite(db, { migrationsFolder })
  return { db: db as Database, close: () => db.$client.close() }
}

export async function openDatabase(url: string) {
  const db = drizzlePg(url, { schema })
  await migratePg(db, { migrationsFolder })
  return { db: db as Database, close: () => db.$client.end() }
}
