import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app.ts'
import { createAuth } from './auth.ts'
import { openDatabase, openLocalDatabase } from './db/client.ts'

const { DATABASE_URL, BETTER_AUTH_SECRET, APP_URL, PORT, NODE_ENV } = process.env

if (NODE_ENV === 'production' && !(DATABASE_URL && BETTER_AUTH_SECRET && APP_URL)) {
  throw new Error('Cần đặt DATABASE_URL, BETTER_AUTH_SECRET và APP_URL khi chạy production')
}

const appUrl = APP_URL || 'http://localhost:5173'
const { db, close } = DATABASE_URL
  ? await openDatabase(DATABASE_URL)
  : await openLocalDatabase('.data/postgres')
const auth = createAuth(db, { appUrl, secret: BETTER_AUTH_SECRET || undefined })
const app = createApp(db, auth, appUrl)

// Bản build của giao diện. Lúc dev thì Vite phục vụ giao diện và chuyển /api sang đây.
app.use('*', serveStatic({ root: './dist' }))

const server = serve({ fetch: app.fetch, port: Number(PORT) || 8787 }, ({ port }) =>
  console.log(`API chạy ở http://localhost:${port}`),
)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close()
    void close().finally(() => process.exit(0))
  })
}
