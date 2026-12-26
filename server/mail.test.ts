import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createScriptMailer, resetPasswordMail } from './mail.ts'

const sendEmail = vi.fn<(message: object) => void>()
const properties = new Map<string, string>()
// Chạy đúng file sẽ dán vào Apps Script, chỉ thay các dịch vụ của Google.
const script = runInNewContext(
  `${readFileSync(new URL('../scripts/gmail-sender.gs', import.meta.url), 'utf8')}; ({ setup, doPost })`,
  {
    console: { log: () => {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (name: string) => properties.get(name) ?? null,
        setProperty: (name: string, value: string) => properties.set(name, value),
      }),
    },
    Utilities: { getUuid: randomUUID },
    MailApp: { sendEmail, getRemainingDailyQuota: () => 100 },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text: string) => ({ setMimeType: () => text }),
    },
  },
) as { setup: () => void; doPost: (event: object) => string }

let server: ReturnType<typeof serve>
let origin: string

beforeAll(async () => {
  script.setup()
  let reply = ''
  const google = new Hono()
  // Giống Google: chạy script rồi chuyển hướng sang địa chỉ khác để lấy kết quả.
  google.post('/exec', async (c) => {
    reply = script.doPost({ postData: { contents: await c.req.text() } })
    return c.redirect('/result')
  })
  google.get('/result', (c) => c.body(reply))
  google.post('/private', (c) => c.html('<html>Đăng nhập Google</html>'))
  origin = await new Promise((resolve) => {
    server = serve({ fetch: google.fetch, port: 0 }, ({ port }) =>
      resolve(`http://localhost:${port}`),
    )
  })
})

beforeEach(() => {
  sendEmail.mockReset()
})
afterAll(() => void server.close())

const createMailer = (path = '/exec', key = properties.get('KEY')!) =>
  createScriptMailer({ url: origin + path, key })
const mail = resetPasswordMail('an@example.com', 'http://localhost/link')

it('gửi qua Apps Script, hỏi thử kết nối thì không gửi gì', async () => {
  const mailer = createMailer()
  await mailer.verify()
  expect(sendEmail).not.toHaveBeenCalled()

  await mailer.send(mail)
  expect(sendEmail).toHaveBeenCalledExactlyOnceWith({
    to: mail.to,
    subject: mail.subject,
    body: mail.text,
    htmlBody: mail.html,
    name: 'BusyBamboo',
  })

  await mailer.send({ ...mail, replyTo: 'binh@example.com' })
  expect(sendEmail).toHaveBeenLastCalledWith(
    expect.objectContaining({ replyTo: 'binh@example.com' }),
  )
})

it('sai khóa thì không gửi', async () => {
  await expect(createMailer('/exec', 'sai').send(mail)).rejects.toThrow('MAIL_SCRIPT_KEY chưa đúng')
  expect(sendEmail).not.toHaveBeenCalled()
})

it('Google từ chối gửi hoặc script chưa mở cho app thì báo lỗi rõ', async () => {
  sendEmail.mockImplementation(() => {
    throw new Error('Service invoked too many times for one day: email.')
  })
  await expect(createMailer().send(mail)).rejects.toThrow('too many times')
  await expect(createMailer('/private').verify()).rejects.toThrow('Anyone')
})
