import { useMutation } from '@tanstack/react-query'
import {
  Download,
  File as FileIcon,
  FileImage,
  FileSpreadsheet,
  FileText,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useId, useState, type DragEvent, type ReactNode } from 'react'
import { MAX_FILE_BYTES } from '../../shared/limits'
import { formatSize, saveFile, splitFileName } from '../lib/file'
import { createId } from '../lib/id'
import { Dialog } from './Dialog'

const ICON_BY_EXTENSION = [
  [/\.(pdf|docx?|txt|md|rtf|odt)$/i, FileText],
  [/\.(xlsx?|csv|ods)$/i, FileSpreadsheet],
  [/\.(png|jpe?g|gif|webp|svg|heic|bmp)$/i, FileImage],
] as const

interface FileRow {
  id: string
  name: string
  /** Dòng phụ dưới tên: cỡ file, ai tải lên. */
  detail: string
  removable: boolean
}

interface PendingUpload {
  id: string
  file: File
  error?: string
}

interface Props {
  files: FileRow[]
  emptyText: string
  onUpload: (file: File) => Promise<void>
  onDownload: (id: string) => Promise<Uint8Array<ArrayBuffer>>
  onRemove: (id: string) => Promise<void>
}

function FileLabel({ name, children }: { name: string; children: ReactNode }) {
  const Icon = ICON_BY_EXTENSION.find(([pattern]) => pattern.test(name))?.[1] ?? FileIcon
  const [head, tail] = splitFileName(name)
  return (
    <>
      <Icon />
      <div className="file-text">
        <strong title={name}>
          <span className="truncate">{head}</span>
          <span>{tail}</span>
        </strong>
        {children}
      </div>
    </>
  )
}

/** Khung tải lên và danh sách file, dùng cho cả kho riêng lẫn tổ chức. */
export function FileSection({ files, emptyText, onUpload, onDownload, onRemove }: Props) {
  const scopeId = useId()
  const [pending, setPending] = useState<PendingUpload[]>([])
  const [dragging, setDragging] = useState(false)
  const [removing, setRemoving] = useState<FileRow | null>(null)

  const drop = (id: string) => setPending((items) => items.filter((item) => item.id !== id))

  const upload = useMutation({
    // Cùng scope thì tải lần lượt từng file, không giữ nhiều file lớn trong bộ nhớ cùng lúc.
    scope: { id: scopeId },
    mutationFn: ({ file }: PendingUpload) => onUpload(file),
    onSuccess: (_data, { id }) => drop(id),
    onError: ({ message }, { id }) =>
      setPending((items) =>
        items.map((item) => (item.id === id ? { ...item, error: message } : item)),
      ),
  })

  const download = useMutation({
    mutationFn: async ({ id, name }: FileRow) => saveFile(await onDownload(id), name),
  })

  const remove = useMutation({
    mutationFn: ({ id }: FileRow) => onRemove(id),
    onSuccess: () => setRemoving(null),
  })

  const addFiles = (list: FileList) => {
    const added = Array.from(list, (file): PendingUpload => {
      const tooLarge = file.size > MAX_FILE_BYTES
      return {
        id: createId(),
        file,
        error: tooLarge ? `File vượt quá ${formatSize(MAX_FILE_BYTES)}` : undefined,
      }
    })
    setPending((items) => [...items, ...added])
    for (const item of added) if (!item.error) upload.mutate(item)
  }

  const retry = (item: PendingUpload) => {
    const next = { ...item, error: undefined }
    setPending((items) => items.map((other) => (other.id === item.id ? next : other)))
    upload.mutate(next)
  }

  const handleDrag = (event: DragEvent) => {
    event.preventDefault()
    setDragging(event.type === 'dragover')
    if (event.type === 'drop') addFiles(event.dataTransfer.files)
  }

  return (
    <>
      <label
        className="dropzone"
        data-dragging={dragging}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrag}
      >
        <input
          type="file"
          multiple
          aria-label="Chọn file để tải lên"
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files)
            // Để chọn lại đúng file vừa rồi vẫn nhận.
            event.target.value = ''
          }}
        />
        <strong>{dragging ? 'Thả file để tải lên' : 'Kéo thả file vào đây'}</strong>
        <span className="hint">Mọi loại file, tối đa {formatSize(MAX_FILE_BYTES)} mỗi file</span>
        <span className="button dropzone-button">
          <Upload />
          Chọn file
        </span>
      </label>

      {download.error && (
        <p className="form-error" role="alert">
          {download.error.message}
        </p>
      )}

      {files.length + pending.length > 0 ? (
        <ul className="file-list">
          {pending.map((item) => (
            <li key={item.id}>
              <FileLabel name={item.file.name}>
                {item.error ? (
                  <span className="form-error" role="alert">
                    {item.error}
                    {item.file.size <= MAX_FILE_BYTES && (
                      <button className="text-button" onClick={() => retry(item)}>
                        Thử lại
                      </button>
                    )}
                  </span>
                ) : (
                  <span>Đang tải lên… · {formatSize(item.file.size)}</span>
                )}
              </FileLabel>
              {item.error && (
                <button
                  className="icon-button"
                  onClick={() => drop(item.id)}
                  aria-label={`Bỏ file ${item.file.name}`}
                >
                  <X />
                </button>
              )}
            </li>
          ))}
          {files.map((file) => (
            <li key={file.id}>
              <FileLabel name={file.name}>
                <span>{file.detail}</span>
              </FileLabel>
              <button
                className="icon-button"
                disabled={download.isPending && download.variables.id === file.id}
                onClick={() => download.mutate(file)}
                aria-label={`Tải xuống: ${file.name}`}
              >
                <Download />
              </button>
              {file.removable && (
                <button
                  className="icon-button icon-button-danger"
                  onClick={() => {
                    remove.reset()
                    setRemoving(file)
                  }}
                  aria-label={`Xóa: ${file.name}`}
                >
                  <Trash2 />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{emptyText}</p>
      )}

      {removing && (
        <Dialog
          title="Xóa file này?"
          submitLabel="Xóa file"
          danger
          pending={remove.isPending}
          error={remove.error?.message}
          onSubmit={() => remove.mutate(removing)}
          onClose={() => setRemoving(null)}
        >
          <p className="break-anywhere">{removing.name} sẽ mất hẳn, không khôi phục được.</p>
        </Dialog>
      )}
    </>
  )
}
