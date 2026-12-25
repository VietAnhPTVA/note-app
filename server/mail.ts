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

export function resetPasswordMail(to: string, url: string): Mail {
  const note =
    'Link dùng được một lần trong 1 giờ. Nếu bạn không yêu cầu, hãy bỏ qua email này, mật khẩu cũ vẫn giữ nguyên.'
  return {
    to,
    subject: 'Đặt lại mật khẩu BusyBamboo',
    text: `Mở link này để đặt mật khẩu mới cho tài khoản BusyBamboo của bạn:\n${url}\n\n${note}`,
    html: `<div style="max-width:480px;margin:0 auto;padding:24px;background:#ffffff;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f2937">
  <h1 style="margin:0 0 16px;font-size:20px">Đặt lại mật khẩu</h1>
  <p style="margin:0 0 24px">Bấm nút bên dưới để đặt mật khẩu mới cho tài khoản BusyBamboo của bạn.</p>
  <p style="margin:0 0 24px"><a href="${url}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#15803d;color:#ffffff;font-weight:bold;text-decoration:none">Đặt mật khẩu mới</a></p>
  <p style="margin:0;font-size:14px;color:#6b7280">${note}</p>
</div>`,
  }
}
