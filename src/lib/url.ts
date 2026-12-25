/** Đưa địa chỉ người dùng gõ về link mở được. Không phải http(s) thì trả null, tránh link `javascript:`. */
export function toWebUrl(text: string) {
  if (!text) return null
  const url = URL.parse(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`)
  return url && /^https?:$/.test(url.protocol) ? url.href : null
}
