const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const imageUrl = (id: string) => `${BASE_URL}/assistant/images/${encodeURIComponent(id)}`

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).catch(() => {
    // 浏览器给的是英文 Failed to fetch，直接显示看不懂
    throw new Error('网络连接失败，请重试')
  })
  if (!res.ok) {
    const detail = await res.json().then((d) => d?.detail).catch(() => null)
    throw new ApiError(res.status, typeof detail === 'string' ? detail : `请求失败（${res.status}）`)
  }
  return res.json() as Promise<T>
}
