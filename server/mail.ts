import { createTransport } from 'nodemailer'

const SCRIPT_TIMEOUT_MS = 30_000

export interface Mail {
  to: string
  subject: string
  text: string
  html: string
}

export type SendMail = (mail: Mail) => Promise<void>

interface Mailer {
  send: SendMail
  /** Hỏi thử kết nối, không gửi email nào. */
  verify: () => Promise<unknown>
}

interface SmtpOptions {
  host: string
  port: number
  user?: string
  password?: string
  from: string
}

export function createSmtpMailer({ host, port, user, password, from }: SmtpOptions): Mailer {
  // Cổng 465 mã hóa ngay từ đầu, các cổng khác kết nối thường rồi mới nâng lên TLS.
  // Có đăng nhập thì bắt buộc TLS để không gửi mật khẩu SMTP dạng chữ thường.
  const transport = createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: Boolean(user),
    auth: user ? { user, pass: password } : undefined,
  })
  const send: SendMail = async (mail) => {
    await transport.sendMail({ from, ...mail })
  }
  return { send, verify: () => transport.verify() }
}

interface ScriptOptions {
  url: string
  key: string
}

/** Gửi từ Gmail qua `scripts/gmail-sender.gs`, dùng HTTPS nên chạy được ở nơi chặn cổng SMTP. */
export function createScriptMailer({ url, key }: ScriptOptions): Mailer {
  const call = async (mail?: Mail) => {
    const response = await fetch(url, {
      method: 'POST',
      body: JSON.stringify({ key, mail }),
      signal: AbortSignal.timeout(SCRIPT_TIMEOUT_MS),
    })
    const result = (await response.json().catch(() => ({
      error: `Apps Script trả lỗi ${response.status}. Kiểm tra MAIL_SCRIPT_URL và quyền truy cập "Anyone".`,
    }))) as { ok?: boolean; error?: string }
    if (!result.ok) throw new Error(result.error)
  }
  return { send: call, verify: () => call() }
}

/** Dùng khi chưa cài gửi email: in email ra log để vẫn bấm được link. */
export const printMail: SendMail = async ({ to, subject, text }) => {
  console.log(`\n--- Email gửi tới ${to} ---\n${subject}\n\n${text}\n---\n`)
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** Viết như thư thường và để lộ nguyên địa chỉ link: nút che link dễ bị coi là lừa đảo, rơi vào thư rác. */
export function resetPasswordMail(to: string, url: string): Mail {
  const request = `BusyBamboo vừa nhận yêu cầu đặt lại mật khẩu cho tài khoản dùng email ${to}.`
  const action = 'Mở link này để đặt mật khẩu mới:'
  const expiry = 'Link dùng được một lần trong 1 giờ.'
  const ignore = 'Nếu bạn không yêu cầu, hãy bỏ qua thư này, mật khẩu cũ vẫn giữ nguyên.'
  return {
    to,
    subject: 'Đặt lại mật khẩu BusyBamboo',
    text: `Chào bạn,\n\n${request}\n\n${action}\n${url}\n\n${expiry} ${ignore}\n\nBusyBamboo`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5">
  <p>Chào bạn,</p>
  <p>${escapeHtml(request)}</p>
  <p>${action}<br><a href="${url}">${url}</a></p>
  <p>${expiry} ${ignore}</p>
  <p>BusyBamboo</p>
</div>`,
  }
}
