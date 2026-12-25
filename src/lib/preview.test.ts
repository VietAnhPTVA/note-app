import { describe, expect, it } from 'vitest'
import { decodeText, MAX_TEXT_BYTES, mimeType, previewKind } from './preview'

describe('previewKind', () => {
  it('chọn cách xem theo đuôi file, không phân biệt hoa thường', () => {
    expect(previewKind('Bảng.JPG')).toBe('image')
    expect(previewKind('de.cuong.pdf')).toBe('pdf')
    expect(previewKind('ghi-chu.md')).toBe('text')
    for (const name of ['bai.docx', 'nen.zip', 'pdf', 'a.constructor']) {
      expect(previewKind(name)).toBeNull()
    }
  })

  it('SVG không được mở như ảnh, HTML chỉ là chữ', () => {
    expect(previewKind('logo.svg')).toBeNull()
    expect(mimeType('logo.svg')).toBe('application/octet-stream')
    expect(mimeType('trang.html')).toBe('text/plain')
  })
})

describe('decodeText', () => {
  const encode = (text: string) => new TextEncoder().encode(text)

  it('đọc đúng tiếng Việt ở UTF-8, UTF-16 và bảng mã cũ của Windows', () => {
    expect(decodeText(encode('Đề cương'))).toBe('Đề cương')
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x10, 0x01, 0xe0, 0x00]))).toBe('Đà')
    expect(decodeText(new Uint8Array([0xd0, 0xe0]))).toBe('Đà')
  })

  it('file dài bị cắt giữa một chữ có dấu vẫn đọc đúng phần đầu', () => {
    const text = decodeText(encode(`${'a'.repeat(MAX_TEXT_BYTES - 1)}ề và phần sau`))
    expect(text).toBe('a'.repeat(MAX_TEXT_BYTES - 1))
  })
})
