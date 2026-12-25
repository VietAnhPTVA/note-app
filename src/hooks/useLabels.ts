import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { api } from '../lib/api'
import { DEFAULT_LABELS } from '../lib/labels'
import type { Label } from '../types'

export const LABELS_KEY = ['/labels']

/** Nhãn có sẵn và nhãn tự tạo của mọi không gian mà người dùng thấy được. */
export function useLabels() {
  const query = useQuery({
    queryKey: LABELS_KEY,
    queryFn: () => api<Label[]>('GET', '/labels'),
    refetchInterval: 60_000,
  })
  const labels = useMemo(() => [...DEFAULT_LABELS, ...(query.data ?? [])], [query.data])
  return { labels, query }
}
