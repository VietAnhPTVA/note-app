import { describe, expect, it } from 'vitest'
import {
  changePassword,
  createVault,
  decryptContent,
  decryptData,
  encryptContent,
  encryptData,
  openVault,
  WrongSecretError,
} from './vault-crypto'

const PASSWORD = 'mật khẩu chính của An'

describe('mã hóa kho riêng', () => {
  it('đúng mật khẩu chính mới mở được, kể cả khi máy khác gõ dấu theo kiểu khác', async () => {
    const { keys, key } = await createVault(PASSWORD)
    const data = await encryptData(key, 'a', { password: 'bí mật' })

    await expect(openVault(keys, 'sai mật khẩu')).rejects.toThrow(WrongSecretError)
    const opened = await openVault(keys, PASSWORD.normalize('NFD'))
    expect(await decryptData(opened, 'a', data)).toEqual({ password: 'bí mật' })
  })

  it('mã khôi phục đặt lại được mật khẩu chính, dữ liệu cũ vẫn đọc được', async () => {
    const { keys, key, recoveryCode } = await createVault(PASSWORD)
    const data = await encryptData(key, 'a', 'dữ liệu cũ')

    const typed = { recoveryCode: recoveryCode.toLowerCase().replaceAll('-', ' ') }
    const { passwordKey } = await changePassword(keys, typed, 'mật khẩu mới')
    const changed = { ...keys, passwordKey }

    await expect(openVault(changed, PASSWORD)).rejects.toThrow(WrongSecretError)
    expect(await decryptData(await openVault(changed, 'mật khẩu mới'), 'a', data)).toBe(
      'dữ liệu cũ',
    )
    await expect(
      changePassword(keys, { recoveryCode: 'AAAA-BBBB' }, 'mật khẩu mới'),
    ).rejects.toThrow(WrongSecretError)
  })

  it('không đọc được khi dữ liệu bị sửa hoặc bị tráo sang mục khác', async () => {
    const { key } = await createVault(PASSWORD)
    const content = new Uint8Array([1, 2, 3])
    const encrypted = await encryptContent(key, 'a', content)

    expect(await decryptContent(key, 'a', encrypted)).toEqual(content)
    await expect(decryptContent(key, 'b', encrypted)).rejects.toThrow()
    encrypted[encrypted.length - 1] ^= 1
    await expect(decryptContent(key, 'a', encrypted)).rejects.toThrow()
  })
})
