import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

const port = 8799
const url = `http://localhost:${port}`

/** Chạy trên bản build thật, dùng Chrome có sẵn trên máy. */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: url,
    screenshot: 'only-on-failure',
    // CHROME_PATH dành cho máy không cài Chrome ở chỗ mặc định.
    ...(process.env.CHROME_PATH
      ? { launchOptions: { executablePath: process.env.CHROME_PATH } }
      : { channel: 'chrome' }),
  },
  webServer: {
    command: 'npm start',
    url,
    env: {
      APP_URL: url,
      PORT: String(port),
      // Không có DATABASE_URL thì dùng dữ liệu tạm, không đụng tới .data của máy.
      DATA_DIR: process.env.DATA_DIR ?? mkdtempSync(join(tmpdir(), 'busybamboo-')),
    },
  },
})
