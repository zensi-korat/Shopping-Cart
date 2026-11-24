import type { z } from 'zod'

// Every failed request becomes an ApiError, so screens handle errors one way.
export class ApiError extends Error {
  readonly status: number // 0 = the request never reached the server

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type ApiOptions<T = unknown> = {
  method?: Method
  body?: unknown
  // { skip: 0, limit: 20 } → ?skip=0&limit=20. undefined values are left out.
  params?: Record<string, string | number | undefined>
  signal?: AbortSignal
  schema?: z.ZodType<T>
}

export const UNREACHABLE_MESSAGE = "Can't reach the server. Is `npm run server` running?"
export const INVALID_RESPONSE_MESSAGE = 'The server sent data in an unexpected format.'
