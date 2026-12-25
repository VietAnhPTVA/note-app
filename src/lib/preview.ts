import { MAX_THUMBNAIL_BYTES } from '../../shared/limits'

export type PreviewKind = 'image' | 'pdf' | 'text'

/**
 * Loại ảnh lấy từ danh sách này, không lấy từ file. SVG cố ý không có: nó chứa được script, mở ảnh
 * ở tab mới là script chạy trong phiên đăng nhập của người xem.
 */
const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  bmp: 'image/bmp',
  heic: 'image/heic',
  heif: 'image/heif',
}

const TEXT_EXTENSIONS = new Set(
  (
    'txt md markdown csv tsv log json jsonl xml yml yaml toml ini conf srt vtt tex sql ' +
    'html htm css scss less js jsx mjs cjs ts tsx vue svelte py ipynb java kt c h cpp hpp cc cs ' +
    'go rs rb php swift dart r m lua sh bash bat ps1'
  ).split(' '),
)

const extensionOf = (name: string) => name.match(/\.([^.]+)$/)?.[1].toLowerCase() ?? ''

export function previewKind(name: string): PreviewKind | null {
  const extension = extensionOf(name)
  if (Object.hasOwn(IMAGE_TYPES, extension)) return 'image'
  if (extension === 'pdf') return 'pdf'
  return TEXT_EXTENSIONS.has(extension) ? 'text' : null
}

export function mimeType(name: string) {
  const kind = previewKind(name)
  if (kind === 'image') return IMAGE_TYPES[extensionOf(name)]
  if (kind === 'pdf') return 'application/pdf'
  return kind === 'text' ? 'text/plain' : 'application/octet-stream'
}

/** Trình duyệt dựng chữ dài hơn mức này thì điện thoại bị đứng. */
export const MAX_TEXT_BYTES = 500 * 1024

/** Đọc phần đầu của file chữ. File cũ không phải UTF-8 thì coi là bảng mã tiếng Việt của Windows. */
export function decodeText(content: Uint8Array<ArrayBuffer>) {
  const head = content.subarray(0, MAX_TEXT_BYTES)
  if (head[0] === 0xff && head[1] === 0xfe) return new TextDecoder('utf-16le').decode(head)
  if (head[0] === 0xfe && head[1] === 0xff) return new TextDecoder('utf-16be').decode(head)
  try {
    // `stream` để ký tự bị cắt đôi ở cuối phần đầu không bị tính là lỗi.
    const stream = head.length < content.length
    return new TextDecoder('utf-8', { fatal: true }).decode(head, { stream })
  } catch {
    return new TextDecoder('windows-1258').decode(head)
  }
}

const THUMBNAIL_WIDTH = 160

/** Trả về undefined nếu file không phải ảnh, hoặc trình duyệt này không đọc được ảnh. */
export async function createThumbnail(file: File): Promise<Blob | undefined> {
  if (previewKind(file.name) !== 'image') return undefined
  try {
    const image = await createImageBitmap(file, {
      resizeWidth: THUMBNAIL_WIDTH,
      resizeQuality: 'medium',
    })
    const canvas = document.createElement('canvas')
    canvas.width = THUMBNAIL_WIDTH
    canvas.height = Math.min(image.height, THUMBNAIL_WIDTH)
    const context = canvas.getContext('2d')!
    // JPEG không có nền trong suốt, không tô trước thì thành đen.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, (canvas.height - image.height) / 2)
    image.close()
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.75),
    )
    return blob && blob.size <= MAX_THUMBNAIL_BYTES ? blob : undefined
  } catch {
    return undefined
  }
}
