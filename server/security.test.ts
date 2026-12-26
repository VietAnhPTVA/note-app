import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Hono } from 'hono'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { securityHeaders } from './security.ts'

let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'security-'))
  await writeFile(join(root, 'index.html'), '<script>alert(1)</script><script src="/a.js"></script>')
})

afterAll(() => rm(root, { recursive: true }))

const request = (folder: string) =>
  new Hono().use(securityHeaders(folder)).get('/', (c) => c.text('ok')).request('/')

it('chỉ cho chạy script của app và đúng đoạn script có sẵn trong trang', async () => {
  const policy = (await request(root)).headers.get('content-security-policy')
  // Mã băm của `alert(1)`.
  expect(policy).toContain(
    "script-src 'self' 'wasm-unsafe-eval' 'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI=';",
  )
  expect(policy).not.toContain('unsafe-inline')
})

it('không cho nhúng vào trang khác, bắt buộc dùng https', async () => {
  const { headers } = await request(root)
  expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
  expect(headers.get('x-content-type-options')).toBe('nosniff')
  expect(headers.get('strict-transport-security')).toMatch(/^max-age=\d+$/)
})

it('chưa build giao diện thì vẫn chạy', async () => {
  expect((await request(join(root, 'khong-co'))).status).toBe(200)
})
