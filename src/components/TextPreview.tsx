import { useMemo } from 'react'
import { formatSize } from '../lib/file'
import { decodeText, MAX_TEXT_BYTES } from '../lib/preview'

interface Props {
  name: string
  content: Uint8Array<ArrayBuffer>
}

/** Luôn hiện nguyên chữ trong file, kể cả HTML và Markdown, nên không có gì trong file chạy được. */
export function TextPreview({ name, content }: Props) {
  const text = useMemo(() => decodeText(content), [content])
  return (
    <div className="viewer-area" tabIndex={0}>
      <div className="viewer-text">
        {content.length > MAX_TEXT_BYTES && (
          <p className="hint">
            Đang hiện {formatSize(MAX_TEXT_BYTES)} đầu trên {formatSize(content.length)}. Tải xuống
            để xem đủ.
          </p>
        )}
        {text ? (
          <pre data-prose={/\.(txt|md|markdown)$/i.test(name)}>{text}</pre>
        ) : (
          <p className="empty">File này trống</p>
        )}
      </div>
    </div>
  )
}
