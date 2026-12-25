import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { PUBLIC_PAGES } from '../shared/public-pages.ts'

/** Phục vụ bản build của giao diện. `/privacy` là file `privacy.html`. */
export function staticPages(root: string) {
  const pages = new Hono()
  for (const page of PUBLIC_PAGES) {
    pages.get(`/${page}`, serveStatic({ root, rewriteRequestPath: () => `/${page}.html` }))
  }
  return pages.use('*', serveStatic({ root }))
}
