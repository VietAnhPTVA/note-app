/**
 * Đọc PDF bằng PDF.js, vì trình duyệt điện thoại không hiện đủ trang khi nhúng PDF thẳng.
 * Bản `legacy` chạy được trên máy đời cũ hơn. File này nặng nên chỉ nạp khi mở một PDF.
 */
import { getDocument, GlobalWorkerOptions, PasswordException } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

export type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'

GlobalWorkerOptions.workerSrc = workerUrl

/** Bảng chữ Nhật, Trung, Hàn, font thay thế và bộ giải mã ảnh quét. PDF nào cần thì mới tải. */
const assetUrls = import.meta.glob<string>(
  [
    '/node_modules/pdfjs-dist/cmaps/*.bcmap',
    '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}',
    '/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm',
  ],
  { query: '?url&no-inline', import: 'default', eager: true },
)
const urlByName = new Map(
  Object.entries(assetUrls).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]),
)

class AssetFactory {
  async fetch({ filename }: { filename: string }) {
    const url = urlByName.get(filename)
    const response = url && (await fetch(url))
    if (!response || !response.ok) throw new Error(`Không tải được ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

export const openPdf = (content: Uint8Array<ArrayBuffer>) =>
  getDocument({
    // PDF.js lấy luôn vùng nhớ được đưa, nên đưa bản sao để còn tải xuống và chia sẻ.
    data: content.slice(),
    BinaryDataFactory: AssetFactory,
    useWorkerFetch: false,
  })

export const isPasswordError = (error: unknown) => error instanceof PasswordException
