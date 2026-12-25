/**
 * Mã hóa kho riêng ngay trong trình duyệt. Mỗi kho có một khóa dữ liệu ngẫu nhiên, khóa này được
 * bọc bằng mật khẩu chính và bằng mã khôi phục. Đổi mật khẩu chính chỉ cần bọc lại khóa, không phải
 * mã hóa lại dữ liệu.
 */
import type { VaultKeys } from '../types'

/** Mức OWASP khuyên dùng cho PBKDF2-HMAC-SHA256. */
const ITERATIONS = 600_000
const IV_BYTES = 12
const SALT_BYTES = 16
const KEY_BYTES = 32
/** Bảng chữ Crockford Base32: 32 ký tự, bỏ I, L, O, U cho khỏi đọc nhầm. */
const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const RECOVERY_LENGTH = 32

type Bytes = Uint8Array<ArrayBuffer>

/** Trình duyệt chỉ cho dùng Web Crypto khi mở app qua HTTPS hoặc localhost. */
export const isCryptoAvailable = () => Boolean(globalThis.crypto?.subtle)

export class WrongSecretError extends Error {}

const randomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length))
const encode = (text: string): Bytes => new TextEncoder().encode(text)
const toBase64 = (bytes: Bytes) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
const fromBase64 = (text: string): Bytes =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0))

/** `context` gắn dữ liệu với đúng chỗ của nó, nên máy chủ không tráo được mục này sang mục khác. */
async function encryptBytes(key: CryptoKey, content: Bytes, context: string): Promise<Bytes> {
  const iv = randomBytes(IV_BYTES)
  const algorithm = { name: 'AES-GCM', iv, additionalData: encode(context) }
  const encrypted = await crypto.subtle.encrypt(algorithm, key, content)
  const result = new Uint8Array(IV_BYTES + encrypted.byteLength)
  result.set(iv)
  result.set(new Uint8Array(encrypted), IV_BYTES)
  return result
}

async function decryptBytes(key: CryptoKey, encrypted: Bytes, context: string): Promise<Bytes> {
  const iv = encrypted.subarray(0, IV_BYTES)
  const algorithm = { name: 'AES-GCM', iv, additionalData: encode(context) }
  return new Uint8Array(
    await crypto.subtle.decrypt(algorithm, key, encrypted.subarray(IV_BYTES)),
  )
}

const importKey = (raw: Bytes) =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])

async function deriveKey(secret: string, salt: Bytes, iterations: number) {
  // Cùng một chữ có dấu có thể được gõ thành chuỗi byte khác nhau tùy máy, nên đưa về một dạng.
  const material = encode(secret.normalize('NFKC'))
  const base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: KEY_BYTES * 8 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** Kết quả gồm số vòng lặp, salt và khóa đã bọc, ngăn cách bằng dấu chấm. */
async function wrapKey(raw: Bytes, secret: string, context: string) {
  const salt = randomBytes(SALT_BYTES)
  const wrapped = await encryptBytes(await deriveKey(secret, salt, ITERATIONS), raw, context)
  return [ITERATIONS, toBase64(salt), toBase64(wrapped)].join('.')
}

async function unwrapKey(wrappedKey: string, secret: string, context: string) {
  const [iterations, salt, wrapped] = wrappedKey.split('.')
  const key = await deriveKey(secret, fromBase64(salt), Number(iterations))
  try {
    return await decryptBytes(key, fromBase64(wrapped), context)
  } catch {
    throw new WrongSecretError()
  }
}

function createRecoveryCode() {
  // 256 chia hết cho 32 nên lấy 5 bit cuối của byte ngẫu nhiên vẫn đều.
  const characters = Array.from(
    randomBytes(RECOVERY_LENGTH),
    (byte) => RECOVERY_ALPHABET[byte & 31],
  ).join('')
  return characters.match(/.{4}/g)!.join('-')
}

const normalizeRecoveryCode = (code: string) =>
  code
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1')

export async function createVault(password: string) {
  const raw = randomBytes(KEY_BYTES)
  const recoveryCode = createRecoveryCode()
  const [passwordKey, recoveryKey, key] = await Promise.all([
    wrapKey(raw, password, 'password'),
    wrapKey(raw, normalizeRecoveryCode(recoveryCode), 'recovery'),
    importKey(raw),
  ])
  return { keys: { passwordKey, recoveryKey } satisfies VaultKeys, key, recoveryCode }
}

export const openVault = async ({ passwordKey }: VaultKeys, password: string) =>
  importKey(await unwrapKey(passwordKey, password, 'password'))

export type VaultSecret = { password: string } | { recoveryCode: string }

/** Bọc lại khóa bằng mật khẩu chính mới. Cần mật khẩu cũ hoặc mã khôi phục. */
export async function changePassword(keys: VaultKeys, secret: VaultSecret, newPassword: string) {
  const raw =
    'password' in secret
      ? await unwrapKey(keys.passwordKey, secret.password, 'password')
      : await unwrapKey(keys.recoveryKey, normalizeRecoveryCode(secret.recoveryCode), 'recovery')
  const [passwordKey, key] = await Promise.all([
    wrapKey(raw, newPassword, 'password'),
    importKey(raw),
  ])
  return { passwordKey, key }
}

export const encryptData = async (key: CryptoKey, id: string, data: unknown) =>
  toBase64(await encryptBytes(key, encode(JSON.stringify(data)), `${id}:data`))

export async function decryptData<T>(key: CryptoKey, id: string, data: string): Promise<T> {
  const bytes = await decryptBytes(key, fromBase64(data), `${id}:data`)
  return JSON.parse(new TextDecoder().decode(bytes)) as T
}

export const encryptContent = (key: CryptoKey, id: string, content: Bytes) =>
  encryptBytes(key, content, `${id}:content`)

export const decryptContent = (key: CryptoKey, id: string, content: Bytes) =>
  decryptBytes(key, content, `${id}:content`)

export const encryptThumbnail = (key: CryptoKey, id: string, thumbnail: Bytes) =>
  encryptBytes(key, thumbnail, `${id}:thumbnail`)

export const decryptThumbnail = (key: CryptoKey, id: string, thumbnail: Bytes) =>
  decryptBytes(key, thumbnail, `${id}:thumbnail`)
