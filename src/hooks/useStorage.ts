import { useQuery } from '@tanstack/react-query'
import type { StorageUsage } from '../../shared/limits'
import { api } from '../lib/api'

export const STORAGE_KEY = ['/storage']

/** Dung lượng của tài khoản, hoặc của một tổ chức. */
export function useStorage(organizationId: string | null = null) {
  return useQuery({
    queryKey: [...STORAGE_KEY, organizationId],
    queryFn: () =>
      api<StorageUsage>('GET', organizationId ? `/storage/organizations/${organizationId}` : '/storage'),
  })
}
