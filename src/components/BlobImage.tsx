import { useCallback, type ComponentProps } from 'react'

interface Props extends Omit<ComponentProps<'img'>, 'ref' | 'src' | 'content'> {
  content: Uint8Array<ArrayBuffer>
  type: string
}

/** Ảnh từ dữ liệu trong bộ nhớ. Địa chỉ tạm tự thu hồi khi không hiện nữa. */
export function BlobImage({ content, type, ...props }: Props) {
  const ref = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(new Blob([content], { type }))
      image.src = url
      return () => URL.revokeObjectURL(url)
    },
    [content, type],
  )
  return <img {...props} ref={ref} />
}
