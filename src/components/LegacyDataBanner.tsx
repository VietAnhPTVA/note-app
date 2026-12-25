import { useMutation, useQueryClient } from '@tanstack/react-query'
import { HardDrive } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { clearLegacyData, readLegacyData } from '../lib/legacy'

const upload = (path: string, item: unknown) =>
  api('POST', path, item).catch((error: unknown) => {
    // Đã nhập ở lần trước bị ngắt giữa chừng.
    if (!(error instanceof ApiError && error.status === 409)) throw error
  })

/** Hỏi chuyển những việc lưu trong trình duyệt từ bản chưa có tài khoản. */
export function LegacyDataBanner() {
  const client = useQueryClient()
  const [data, setData] = useState<ReturnType<typeof readLegacyData> | null>(readLegacyData)

  const importData = useMutation({
    mutationFn: async ({ tasks, slots }: ReturnType<typeof readLegacyData>) => {
      for (const task of tasks) await upload('/tasks', task)
      for (const slot of slots) await upload('/reminders', slot)
      clearLegacyData()
      await client.invalidateQueries()
    },
    onSuccess: () => setData(null),
  })

  if (!data || data.tasks.length + data.slots.length === 0) return null

  return (
    <section className="card banner" aria-label="Dữ liệu cũ">
      <HardDrive />
      <div>
        <strong>
          Trình duyệt này còn {data.tasks.length} việc và {data.slots.length} khung giờ nhắc
        </strong>
        <p>
          {importData.isError
            ? 'Chưa chuyển hết. Bạn thử lại nhé, việc đã chuyển không bị lặp.'
            : 'Đây là dữ liệu từ trước khi có tài khoản.'}
        </p>
      </div>
      <button
        className="button"
        disabled={importData.isPending}
        onClick={() => importData.mutate(data)}
      >
        Chuyển vào tài khoản
      </button>
      <button className="button" onClick={() => setData(null)}>
        Để sau
      </button>
    </section>
  )
}
