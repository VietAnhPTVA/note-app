import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

/** Hiện công khai ở trang Giới thiệu, Quyền riêng tư và Điều khoản. */
const CONTACT_EMAIL = 'busybamboo.admin@gmail.com'

/**
 * Ghép phần chung trong `partials` vào các trang HTML, rồi điền email liên hệ và thẻ xác minh của
 * Search Console.
 */
export function htmlPages(): Plugin {
  let root = ''
  let verification = ''

  return {
    name: 'html-pages',
    configResolved(config) {
      root = config.root
      verification = config.env.VITE_GOOGLE_SITE_VERIFICATION?.trim() ?? ''
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const page = html
          .replace(/<!--include (\w+)-->/g, (_, name: string) =>
            readFileSync(resolve(root, 'partials', `${name}.html`), 'utf8').trim(),
          )
          .replaceAll('<!--contact-->', `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`)
        return {
          html: page,
          tags: verification
            ? [
                {
                  tag: 'meta',
                  attrs: { name: 'google-site-verification', content: verification },
                  injectTo: 'head',
                },
              ]
            : [],
        }
      },
    },
  }
}
