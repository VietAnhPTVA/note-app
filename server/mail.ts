import { createTransport } from 'nodemailer'

export interface Mail {
  to: string
  subject: string
  text: string
  html: string
}

export type SendMail = (mail: Mail) => Promise<void>

interface SmtpOptions {
  host: string
  port: number
  user?: string
  password?: string
  from: string
}

export function createSmtpMailer({ host, port, user, password, from }: SmtpOptions) {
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

/** Dùng lúc dev khi chưa cài SMTP: in email ra terminal để vẫn bấm được link. */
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
