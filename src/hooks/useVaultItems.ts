import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiBytes } from '../lib/api'
import { createId } from '../lib/id'
import {
  decryptContent,
  decryptData,
  decryptThumbnail,
  encryptContent,
  encryptData,
  encryptThumbnail,
} from '../lib/vault-crypto'
import { STORAGE_KEY } from './useStorage'
import type { DocumentData, LoginData, VaultDocument, VaultLogin } from '../types'

const ITEMS_KEY = ['/vault/items']

async function loadItems(key: CryptoKey) {
  const rows = await api<{ id: string; data: string }[]>('GET', '/vault/items')
  const results = await Promise.allSettled(
    rows.map(async ({ id, data }) => ({
      ...(await decryptData<LoginData | DocumentData>(key, id, data)),
      id,
    })),
  )
  const items = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
  return {
    logins: items
      .filter((item): item is VaultLogin => item.kind === 'login')
      .toSorted((a, b) => a.name.localeCompare(b.name, 'vi')),
    documents: items.filter((item): item is VaultDocument => item.kind === 'document'),
    unreadable: rows.length - items.length,
  }
}

/** Các mục trong kho đang mở. Dữ liệu đã giải mã bị bỏ khỏi bộ nhớ đệm ngay khi khóa kho. */
export function useVaultItems(key: CryptoKey) {
  const client = useQueryClient()
  const refresh = () => {
    void client.invalidateQueries({ queryKey: STORAGE_KEY })
    return client.invalidateQueries({ queryKey: ITEMS_KEY })
  }

  const query = useQuery({
    queryKey: ITEMS_KEY,
    queryFn: () => loadItems(key),
    refetchInterval: 30_000,
    gcTime: 0,
  })

  const saveLogin = useMutation({
    mutationFn: async ({ id, ...login }: LoginData & { id?: string }) => {
      const itemId = id ?? createId()
      const data = await encryptData(key, itemId, login)
      await (id
        ? api('PATCH', `/vault/items/${id}`, { data })
        : api('POST', '/vault/items', { id: itemId, data }))
      await refresh()
    },
  })

  const remove = async (id: string) => {
    await api('DELETE', `/vault/items/${id}`)
    await refresh()
  }

  const upload = async (file: File, thumbnail?: Blob) => {
    const id = createId()
    const document: DocumentData = {
      kind: 'document',
      name: file.name,
      size: file.size,
      hasThumbnail: Boolean(thumbnail),
    }
    const content = await encryptContent(key, id, new Uint8Array(await file.arrayBuffer()))
    const form = new FormData()
    form.set('id', id)
    form.set('data', await encryptData(key, id, document))
    form.set('content', new Blob([content]))
    if (thumbnail) {
      const bytes = new Uint8Array(await thumbnail.arrayBuffer())
      form.set('thumbnail', new Blob([await encryptThumbnail(key, id, bytes)]))
    }
    await api('POST', '/vault/files', form)
    await refresh()
  }

  const download = async (id: string) => {
    const encrypted = await apiBytes(`/vault/items/${id}/content`)
    return decryptContent(key, id, encrypted).catch(() => {
      throw new Error('Tài liệu bị hỏng nên không giải mã được.')
    })
  }

  const loadThumbnail = async (id: string) =>
    decryptThumbnail(key, id, await apiBytes(`/vault/items/${id}/thumbnail`))

  return { query, saveLogin, remove, upload, download, loadThumbnail }
}

export type SaveLogin = ReturnType<typeof useVaultItems>['saveLogin']
