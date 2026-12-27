import { useId } from 'react'
import type { StorageUsage } from '../../shared/limits'
import { formatSize } from '../lib/file'

interface Props {
  usage: StorageUsage
  /** Dung lượng này là của ai: "Tài khoản", "Nhóm". */
  owner: string
}

export function StorageMeter({ usage: { limitBytes, fileBytes, dataBytes }, owner }: Props) {
  const id = useId()
  const used = fileBytes + dataBytes
  return (
    <div className="storage-meter">
      <label htmlFor={id}>
        {owner} đã dùng {formatSize(used)} / {formatSize(limitBytes)}
      </label>
      <progress id={id} className="progress" value={Math.min(used, limitBytes)} max={limitBytes} />
      {used >= limitBytes && (
        <p>
          Đã hết dung lượng. Mọi thứ đã lưu vẫn còn nguyên. Xóa bớt file hoặc dữ liệu cũ để thêm mới.
        </p>
      )}
    </div>
  )
}
