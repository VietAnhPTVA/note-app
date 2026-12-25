import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Organization } from '../types'

export const ORGANIZATIONS_KEY = ['/organizations']

const EMPTY: Organization[] = []

export function useOrganizations() {
  const query = useQuery({
    queryKey: ORGANIZATIONS_KEY,
    queryFn: () => api<Organization[]>('GET', '/organizations'),
    refetchInterval: 60_000,
  })
  return { organizations: query.data ?? EMPTY, query }
}
