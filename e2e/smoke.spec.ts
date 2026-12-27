import { expect, test, type Page } from '@playwright/test'
import { PUBLIC_PAGES } from '../shared/public-pages.ts'

const VIEWS = [
  'day',
  'week',
  'month',
  'year',
  'study',
  'ideas',
  'focus',
  'stats',
  'vault',
  'labels',
  'reminders',
  'google',
  'account',
  'search',
  'review',
]

const PDF = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 37>>stream
BT /F1 24 Tf 20 40 Td (Xin chao) Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>`

/** Lỗi JavaScript và lỗi trong console, gồm cả những gì CSP chặn. */
function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

/** Chỉ có khi đã đăng nhập. */
const getMenu = (page: Page) => page.getByRole('navigation', { name: 'Menu' })

async function signUp(page: Page) {
  const email = `smoke-${crypto.randomUUID()}@example.com`
  await page.goto('/')
  await page.getByRole('button', { name: 'Đăng ký' }).click()
  await page.getByLabel('Tên').fill('Minh Anh')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('mat-khau-dai')
  await page.getByRole('button', { name: 'Đăng ký' }).click()
  await expect(getMenu(page)).toBeVisible()
}

test('trang nào cũng mở được, không báo lỗi', async ({ page }) => {
  const errors = watchErrors(page)
  for (const path of PUBLIC_PAGES) {
    await page.goto(`/${path}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }

  await signUp(page)
  for (const view of VIEWS) {
    await test.step(view, async () => {
      await page.goto(`/?view=${view}`)
      await expect(getMenu(page)).toBeVisible()
      await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
      // Chờ tải xong để bắt cả lỗi xảy ra sau khi có dữ liệu.
      await page.waitForLoadState('networkidle')
    })
  }
  expect(errors).toEqual([])
})

test('tạo kho riêng, tải PDF lên rồi xem được ngay trong app', async ({ page }) => {
  const errors = watchErrors(page)
  await signUp(page)
  await page.goto('/?view=vault')
  await page.getByLabel('Mật khẩu chính mới', { exact: true }).fill('bon-tu-ghep-lai')
  await page.getByLabel('Nhập lại mật khẩu chính mới').fill('bon-tu-ghep-lai')
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await page.getByLabel('Tôi đã cất mã khôi phục').check()
  await page.getByRole('button', { name: 'Tạo kho' }).click()

  await page
    .getByLabel('Chọn file để tải lên')
    .setInputFiles({ name: 'don.pdf', mimeType: 'application/pdf', buffer: Buffer.from(PDF) })
  await page.getByRole('button', { name: 'Xem: don.pdf' }).click()
  await expect(page.locator('.pdf-page canvas')).toBeVisible()
  expect(errors).toEqual([])
})

test('app trên iPhone: menu dưới và ô thêm việc luôn nằm trong màn hình', async ({ page }) => {
  await page.setViewportSize({ width: 428, height: 600 })
  // Chrome không có thuộc tính này, chỉ app đã thêm vào màn hình chính iPhone mới có.
  await page.addInitScript(() => Object.assign(navigator, { standalone: true }))
  await signUp(page)
  const app = page.locator('.app')
  const menu = page.locator('.bottom-menu')
  const dock = page.locator('.add-dock')

  for (const top of [0, 10_000]) {
    await app.evaluate((element, y) => (element.scrollTop = y), top)
    const [menuBox, dockBox] = [await menu.boundingBox(), await dock.boundingBox()]
    expect(menuBox!.y + menuBox!.height).toBeCloseTo(600, 0)
    expect(dockBox!.y + dockBox!.height).toBeCloseTo(menuBox!.y, 0)
  }
  // Cuộn trong .app, cả trang phải đứng yên thì menu mới không lệch.
  expect(await app.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('app Android đọc được file xác nhận nó thuộc về trang này', async ({ request }) => {
  const response = await request.get('/.well-known/assetlinks.json')
  expect(response.headers()['content-type']).toContain('application/json')
  const [{ target }] = await response.json()
  expect(target.package_name).toBe('com.busybamboo.app')
})
