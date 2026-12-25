export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** `body` là FormData thì gửi dạng form (có kèm file), còn lại gửi JSON. */
async function request(method: string, path: string, body?: unknown) {
  const isForm = body instanceof FormData
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined || isForm ? undefined : { 'content-type': 'application/json' },
    body: body === undefined || isForm ? body : JSON.stringify(body),
    // PUT là lưu tự động ghi chú, phải gửi xong cả khi người dùng vừa đóng tab.
    keepalive: method === 'PUT',
  }).catch(() => {
    throw new ApiError(0, 'Chưa kết nối được máy chủ')
  })
  if (!response.ok) {
    const data = await response.json().catch(() => undefined)
    throw new ApiError(response.status, data?.message ?? 'Máy chủ gặp lỗi')
  }
  return response
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await request(method, path, body)
  return response.status === 204
    ? (undefined as T)
    : await response.json().catch(() => undefined)
}

export const apiBytes = async (path: string) =>
  new Uint8Array(await (await request('GET', path)).arrayBuffer())
