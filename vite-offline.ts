import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const PUBLIC_FILES = ['favicon.svg', 'icon-192.png', 'manifest.webmanifest']

/**
 * Ghi vào `sw.js` danh sách file cần để mở app khi mất mạng. Mã phiên bản tính từ nội dung các file,
 * nên bản build nào đổi giao diện thì trình duyệt cũng thấy `sw.js` mới và tải lại cả bộ.
 */
export function offlineApp(): Plugin {
  return {
    name: 'offline-app',
    apply: 'build',
    writeBundle({ dir = 'dist' }, bundle) {
      const html = readFileSync(join(dir, 'index.html'), 'utf8')
      // Phần chỉ tải khi cần, như thư viện đọc PDF, không có trong index.html nên không lưu.
      const assets = Object.keys(bundle).filter((name) => html.includes(name) || name.endsWith('.woff2'))
      const files = [...assets, ...PUBLIC_FILES]

      const hash = createHash('sha256').update(html)
      for (const file of files) hash.update(readFileSync(join(dir, file)))
      const build = {
        version: hash.digest('hex').slice(0, 12),
        files: ['/', ...files.map((file) => `/${file}`)],
      }
      const path = join(dir, 'sw.js')
      writeFileSync(path, `self.APP_BUILD = ${JSON.stringify(build)}\n${readFileSync(path, 'utf8')}`)
    },
  }
}
