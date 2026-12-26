import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { secureHeaders } from 'hono/secure-headers'

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60

/** Mã băm của các đoạn script viết thẳng trong trang, để CSP cho đúng những đoạn đó chạy. */
function inlineScriptHashes(root: string) {
  // Lúc dev chưa build thì chưa có thư mục này, và trang do Vite phục vụ.
  if (!existsSync(root)) return []
  const scripts = readdirSync(root)
    .filter((name) => name.endsWith('.html'))
    .flatMap((name) => [...readFileSync(join(root, name), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)])
    .map(([, script]) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`)
  return [...new Set(scripts)]
}

/**
 * Header bảo mật cho mọi phản hồi. Trang chỉ chạy được script và gọi được dữ liệu của chính app, nên
 * kẻ xấu có chèn được mã vào trang thì mã đó cũng không chạy và không gửi dữ liệu đi nơi khác được.
 * `root` là thư mục bản build của giao diện.
 */
export const securityHeaders = (root: string) =>
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      // PDF.js giải mã ảnh quét bằng WebAssembly.
      scriptSrc: ["'self'", "'wasm-unsafe-eval'", ...inlineScriptHashes(root)],
      imgSrc: ["'self'", 'data:', 'blob:'],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'self'"],
      // Không cho trang khác nhúng app vào khung ẩn để lừa bấm nút.
      frameAncestors: ["'none'"],
    },
    xFrameOptions: 'DENY',
    // Link đặt lại mật khẩu và link mời có mã bí mật trên địa chỉ, không để lộ sang trang khác.
    referrerPolicy: 'same-origin',
    strictTransportSecurity: `max-age=${ONE_YEAR_SECONDS}`,
    permissionsPolicy: { camera: [], microphone: [], geolocation: [], payment: [], usb: [] },
  })
