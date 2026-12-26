// Gửi email của BusyBamboo từ chính Gmail đang chứa script này. Mã này chạy ở script.google.com,
// không chạy trong app. Cách cài nằm trong README, mục "Quên mật khẩu và gửi email".

/** Chạy một lần lúc cài: xin quyền gửi email rồi in khóa ra log để điền vào MAIL_SCRIPT_KEY. */
function setup() {
  const properties = PropertiesService.getScriptProperties()
  if (!properties.getProperty('KEY')) {
    properties.setProperty('KEY', Utilities.getUuid() + Utilities.getUuid())
  }
  console.log('Hôm nay còn gửi được ' + MailApp.getRemainingDailyQuota() + ' email')
  console.log('MAIL_SCRIPT_KEY: ' + properties.getProperty('KEY'))
}

function doPost(event) {
  return ContentService.createTextOutput(JSON.stringify(handle(event))).setMimeType(
    ContentService.MimeType.JSON,
  )
}

// Apps Script luôn trả mã 200, nên lỗi phải nằm trong nội dung.
function handle(event) {
  try {
    const { key, mail } = JSON.parse(event.postData.contents)
    const expected = PropertiesService.getScriptProperties().getProperty('KEY')
    if (!expected || key !== expected) return { error: 'MAIL_SCRIPT_KEY chưa đúng' }
    // Không kèm mail là app chỉ hỏi thử kết nối lúc khởi động.
    if (mail) {
      MailApp.sendEmail({
        to: mail.to,
        subject: mail.subject,
        body: mail.text,
        htmlBody: mail.html,
        name: 'BusyBamboo',
        ...(mail.replyTo && { replyTo: mail.replyTo }),
      })
    }
    return { ok: true }
  } catch (error) {
    return { error: String(error) }
  }
}
