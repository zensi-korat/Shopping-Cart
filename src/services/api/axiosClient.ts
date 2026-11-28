import axios from 'axios'
import { z } from 'zod'
import { INVALID_RESPONSE_MESSAGE, UNREACHABLE_MESSAGE } from '@/constants/messages'
import { ApiError, type ApiOptions } from './ApiError'

// No baseURL: the browser calls /api/... on Vite, and the Vite proxy forwards it to Express.
export const http = axios.create({
  headers: { Accept: 'application/json' },
  timeout: 15_000,
})

// axios already throws for 4xx/5xx; here we turn its AxiosError into our ApiError.
http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    throw toApiError(error)
  },
)

function toApiError(error: unknown): unknown {
  // Cancelled on purpose (TanStack Query aborts requests it no longer needs): pass it through.
  if (axios.isCancel(error)) return error
  if (!axios.isAxiosError(error)) return error

  // Sent, but no response came back: server down, offline or timeout.
  if (!error.response) return new ApiError(0, UNREACHABLE_MESSAGE)

  const { status, data } = error.response
  // The Vite proxy answers 502 with an empty body when our server is down.
  if (status === 502) return new ApiError(status, UNREACHABLE_MESSAGE)

  const message =
    typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
      ? data.message
      : `Request failed (${status})`
  return new ApiError(status, message)
}

export async function api<T = unknown>(
  path: string,
  { method = 'GET', body, params, signal, schema }: ApiOptions<T> = {},
): Promise<T> {
  // axios turns `data` into JSON, sets Content-Type, and parses the reply for us.
  const response = await http.request<T>({ url: path, method, data: body, params, signal })
  // 204 No Content: axios gives an empty string; we return undefined.
  const data = response.status === 204 ? undefined : response.data
  if (!schema) return data as T

  const result = schema.safeParse(data)
  if (!result.success) {
    console.error(`Unexpected response from ${path}:\n${z.prettifyError(result.error)}`)
    throw new ApiError(response.status, INVALID_RESPONSE_MESSAGE)
  }
  return result.data
}
