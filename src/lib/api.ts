import { isGatewayError, setOffline } from './connection'

/** Mạng yếu thì thà hiện dữ liệu đã lưu trên máy còn hơn chờ mãi. */
const LOAD_TIMEOUT_MS = 20_000

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Hết dung lượng: máy chủ trả sẵn câu báo cho người dùng. */
export const isStorageFull = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status === 413

/** `body` là FormData thì gửi dạng form (có kèm file), còn lại gửi JSON. */
async function request(method: string, path: string, body?: unknown, signal?: AbortSignal) {
  const isForm = body instanceof FormData
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined || isForm ? undefined : { 'content-type': 'application/json' },
    body: body === undefined || isForm ? body : JSON.stringify(body),
    // PUT là lưu tự động ghi chú, phải gửi xong cả khi người dùng vừa đóng tab.
    keepalive: method === 'PUT',
    signal,
  }).catch(() => {
    setOffline(true)
    throw new ApiError(0, 'Chưa kết nối được máy chủ')
  })
  setOffline(isGatewayError(response.status))
  if (!response.ok) {
    const data = await response.json().catch(() => undefined)
    throw new ApiError(response.status, data?.message ?? 'Máy chủ gặp lỗi')
  }
  return response
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const signal = method === 'GET' ? AbortSignal.timeout(LOAD_TIMEOUT_MS) : undefined
  const response = await request(method, path, body, signal)
  return response.status === 204
    ? (undefined as T)
    : await response.json().catch(() => undefined)
}

export const apiBytes = async (path: string) =>
  new Uint8Array(await (await request('GET', path)).arrayBuffer())
