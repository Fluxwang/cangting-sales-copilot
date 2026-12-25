import { mockRequest } from './mock'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

export const isMock = BASE_URL === ''

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Method = 'GET' | 'POST' | 'PATCH'

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (isMock) return mockRequest(method, path, body) as Promise<T>

  const isForm = body instanceof FormData
  const res = await fetch(BASE_URL + path, {
    method,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const detail = await res.json().then((d) => d?.detail).catch(() => null)
    throw new ApiError(res.status, typeof detail === 'string' ? detail : `请求失败（${res.status}）`)
  }
  return res.json() as Promise<T>
}
