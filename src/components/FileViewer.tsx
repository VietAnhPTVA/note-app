import { useMutation, useQuery } from '@tanstack/react-query'
import { Download, Share2, X } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useState } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { saveFile, splitFileName } from '../lib/file'
import { mimeType, previewKind } from '../lib/preview'
import type { FileRow } from './FileSection'
import { ImagePreview } from './ImagePreview'
import { LoadStatus } from './LoadStatus'
import { PdfPreview } from './PdfPreview'
import { TextPreview } from './TextPreview'

interface Props {
  file: FileRow
  /** Cả danh sách, để chuyển qua ảnh trước và ảnh sau. */
  files: FileRow[]
  onChange: (file: FileRow) => void
  onLoad: (id: string) => Promise<Uint8Array<ArrayBuffer>>
  onClose: () => void
}

/** Xem file toàn màn hình. Loại chưa xem được thì hiện thông tin và nút tải xuống. */
export function FileViewer({ file, files, onChange, onLoad, onClose }: Props) {
  const titleId = useId()
  const isTouch = useMediaQuery('(pointer: coarse)')
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null)
  const kind = previewKind(file.name)
  const query = useQuery({
    queryKey: ['file-content', file.id],
    queryFn: () => onLoad(file.id),
    enabled: kind !== null,
    staleTime: Infinity,
    // Nội dung của kho riêng đã giải mã, đóng khung xem là bỏ ngay.
    gcTime: 0,
  })
  const content = query.data

  const download = useMutation({
    mutationFn: async () => saveFile(content ?? (await onLoad(file.id)), file.name),
  })

  const shared = content && {
    files: [new File([content], file.name, { type: mimeType(file.name) })],
  }
  const canShare = isTouch && shared && navigator.canShare?.(shared)

  const images = files.filter((item) => previewKind(item.name) === 'image')
  const position = images.findIndex((item) => item.id === file.id) + 1
  const move = (next: number) => {
    const image = images[next - 1]
    if (!image) return
    download.reset()
    onChange(image)
  }
  const handleKeyDown = useEffectEvent(({ key }: KeyboardEvent) => {
    if (kind !== 'image') return
    if (key === 'ArrowLeft') move(position - 1)
    if (key === 'ArrowRight') move(position + 1)
  })
  // Nghe ở document vì nút vừa bấm có thể bị tắt, lúc đó phím không còn đi qua khung xem.
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])

  const fail = (message: string) => setFailure({ id: file.id, message })
  const message =
    kind === null
      ? 'Loại file này chưa xem được trong app.'
      : failure?.id === file.id
        ? failure.message
        : null
  const [head, tail] = splitFileName(file.name)

  return (
    <dialog
      className="viewer"
      aria-labelledby={titleId}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onClose={onClose}
    >
      <header className="viewer-head">
        <button
          className="icon-button"
          onClick={(event) => event.currentTarget.closest('dialog')!.close()}
          aria-label="Đóng"
        >
          <X />
        </button>
        <div className="file-text">
          <strong id={titleId} title={file.name}>
            <span className="truncate">{head}</span>
            <span>{tail}</span>
          </strong>
          <span className="truncate">{file.detail}</span>
        </div>
        {canShare && (
          <button
            className="icon-button"
            // Người dùng đóng bảng chia sẻ cũng ném lỗi, không có gì phải báo.
            onClick={() => void navigator.share(shared).catch(() => {})}
            aria-label="Chia sẻ"
          >
            <Share2 />
          </button>
        )}
        <button
          className="icon-button"
          disabled={download.isPending}
          onClick={() => download.mutate()}
          aria-label="Tải xuống"
        >
          <Download />
        </button>
      </header>

      {download.error && (
        <p className="form-error viewer-error" role="alert">
          {download.error.message}
        </p>
      )}

      {message ? (
        <div className="screen-message viewer-message">
          <p>{message}</p>
          <button
            className="button button-primary"
            disabled={download.isPending}
            onClick={() => download.mutate()}
          >
            Tải xuống
          </button>
        </div>
      ) : !content ? (
        <LoadStatus query={query} onlineOnly="Tài liệu" />
      ) : kind === 'image' ? (
        <ImagePreview
          key={file.id}
          name={file.name}
          content={content}
          position={position}
          total={images.length}
          onMove={move}
          onError={fail}
        />
      ) : kind === 'pdf' ? (
        <PdfPreview content={content} onError={fail} />
      ) : (
        <TextPreview name={file.name} content={content} />
      )}
    </dialog>
  )
}
