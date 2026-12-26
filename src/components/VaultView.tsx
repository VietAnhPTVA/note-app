import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { VaultLock } from '../hooks/useVaultLock'
import { api } from '../lib/api'
import { isCryptoAvailable } from '../lib/vault-crypto'
import type { VaultKeys } from '../types'
import { LoadStatus } from './LoadStatus'
import { VaultContents } from './VaultContents'
import { VaultGate } from './VaultGate'
import { VaultSetup } from './VaultSetup'
import { VaultUnlock } from './VaultUnlock'

const KEYS_KEY = ['/vault']

interface Props {
  vault: VaultLock
}

/** Chọn màn theo trạng thái kho: chưa tạo, đang khóa hoặc đang mở. */
export function VaultView({ vault: { unlocked, unlock, lock } }: Props) {
  const client = useQueryClient()
  const available = isCryptoAvailable()
  const query = useQuery({
    queryKey: KEYS_KEY,
    queryFn: () => api<VaultKeys | null>('GET', '/vault'),
    enabled: available,
  })
  const keys = query.data

  if (!available) {
    return (
      <p className="screen-message">
        Kho riêng cần kết nối an toàn. Bạn mở app bằng https hoặc localhost.
      </p>
    )
  }
  if (keys === undefined) return <LoadStatus query={query} onlineOnly="Kho riêng" />

  const open = (nextKeys: VaultKeys, key: CryptoKey) => {
    client.setQueryData(KEYS_KEY, nextKeys)
    unlock({ key, recoveryKey: nextKeys.recoveryKey })
  }

  if (!keys) {
    return (
      <VaultGate>
        <VaultSetup onCreated={open} />
      </VaultGate>
    )
  }
  if (unlocked?.recoveryKey !== keys.recoveryKey) {
    return (
      <VaultGate>
        <VaultUnlock
          keys={keys}
          onOpen={open}
          onDeleted={() => client.setQueryData(KEYS_KEY, null)}
        />
      </VaultGate>
    )
  }
  return (
    <VaultContents
      vaultKey={unlocked.key}
      keys={keys}
      onLock={lock}
      onPasswordChanged={(passwordKey) => client.setQueryData(KEYS_KEY, { ...keys, passwordKey })}
    />
  )
}
