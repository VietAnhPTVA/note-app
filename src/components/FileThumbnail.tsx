import { useQuery } from '@tanstack/react-query'
import { File as FileIcon, FileImage, FileSpreadsheet, FileText } from 'lucide-react'
import { useRef } from 'react'
import { useInView } from '../hooks/useInView'
import { BlobImage } from './BlobImage'

const ICON_BY_EXTENSION = [
  [/\.(pdf|docx?|txt|md|rtf|odt)$/i, FileText],
  [/\.(xlsx?|csv|ods)$/i, FileSpreadsheet],
  [/\.(png|jpe?g|gif|webp|svg|heic|bmp)$/i, FileImage],
] as const

interface Props {
  name: string
  /** Bỏ trống khi file không có ảnh thu nhỏ, lúc đó hiện icon theo đuôi file. */
  id?: string
  onLoad?: (id: string) => Promise<Uint8Array<ArrayBuffer>>
}

export function FileThumbnail({ name, id, onLoad }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref)
  const { data } = useQuery({
    queryKey: ['file-thumbnail', id],
    queryFn: () => onLoad!(id!),
    enabled: Boolean(id && onLoad) && inView,
    staleTime: Infinity,
    // Ảnh của kho riêng đã giải mã, không giữ lại sau khi khóa kho.
    gcTime: 0,
  })
  const Icon = ICON_BY_EXTENSION.find(([pattern]) => pattern.test(name))?.[1] ?? FileIcon

  return (
    <span className="file-thumbnail" ref={ref}>
      {data ? <BlobImage content={data} type="image/jpeg" alt="" /> : <Icon />}
    </span>
  )
}
