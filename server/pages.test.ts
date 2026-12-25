import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { PUBLIC_PAGES } from '../shared/public-pages.ts'
import { staticPages } from './pages.ts'

let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'pages-'))
  const names = ['index', ...PUBLIC_PAGES, 'google123']
  await Promise.all(names.map((name) => writeFile(join(root, `${name}.html`), `trang ${name}`)))
})

afterAll(() => rm(root, { recursive: true }))

it.each([
  ['/', 'trang index'],
  ['/about', 'trang about'],
  ['/privacy', 'trang privacy'],
  ['/terms', 'trang terms'],
  // File xác minh của Search Console.
  ['/google123.html', 'trang google123'],
])('%s mở thẳng được, không chuyển hướng', async (path, body) => {
  const response = await staticPages(root).request(path)
  expect(response.status).toBe(200)
  expect(await response.text()).toBe(body)
})

it('địa chỉ lạ vẫn báo không tìm thấy', async () => {
  expect((await staticPages(root).request('/khong-co')).status).toBe(404)
})
