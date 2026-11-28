import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { INVALID_RESPONSE_MESSAGE, UNREACHABLE_MESSAGE } from '@/constants/messages'
import { ApiError } from '../ApiError'
import { api, http } from '../axiosClient'

function mockFetch(response: Response | Error) {
  const fake = vi.fn((..._args: unknown[]) =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', fake)
  return fake
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function sentRequest(fake: ReturnType<typeof mockFetch>) {
  const [input, init] = fake.mock.calls[0] as [RequestInfo, RequestInit?]
  return new Request(input, init)
}

// In Node axios would use the http module; the 'fetch' adapter routes it through our fake.
// Node's fetch also needs a full URL, which the browser gets from the page.
beforeAll(() => {
  http.defaults.adapter = 'fetch'
  http.defaults.baseURL = 'http://localhost:5173'
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('api()', () => {
  it('returns the parsed JSON on success', async () => {
    mockFetch(json(200, { id: 1, title: 'Phone' }))
    await expect(api('/api/products/1')).resolves.toEqual({ id: 1, title: 'Phone' })
  })

  it('with a schema: returns the checked data', async () => {
    mockFetch(json(200, { id: 1, title: 'Phone' }))
    const schema = z.object({ id: z.number() })
    await expect(api('/api/products/1', { schema })).resolves.toEqual({ id: 1 })
  })

  it('with a schema: a wrong shape becomes an ApiError', async () => {
    mockFetch(json(200, { id: 'one' }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = await api('/api/products/1', { schema: z.object({ id: z.number() }) }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 200, message: INVALID_RESPONSE_MESSAGE })
  })

  it('sends params as a query string, leaving out undefined', async () => {
    const fake = mockFetch(json(200, {}))
    await api('/api/products', { params: { skip: 20, limit: 10, q: undefined } })
    expect(sentRequest(fake).url).toBe('http://localhost:5173/api/products?skip=20&limit=10')
  })

  it('POST: sends the body as JSON', async () => {
    const fake = mockFetch(json(201, {}))
    await api('/api/products', { method: 'POST', body: { title: 'Phone' } })

    const req = sentRequest(fake)
    expect(req.method).toBe('POST')
    expect(await req.text()).toBe('{"title":"Phone"}')
    expect(req.headers.get('Content-Type')).toContain('application/json')
  })

  it('204 No Content resolves to undefined', async () => {
    mockFetch(new Response(null, { status: 204 }))
    await expect(api('/api/products/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it("4xx: an ApiError with the server's own message", async () => {
    mockFetch(json(404, { message: 'Product not found' }))
    const error = await api('/api/products/999').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, message: 'Product not found' })
  })

  it('an error without a message falls back to the status', async () => {
    mockFetch(json(500, {}))
    await expect(api('/api/products')).rejects.toMatchObject({ status: 500, message: 'Request failed (500)' })
  })

  it('502 from the Vite proxy: the server is down', async () => {
    mockFetch(new Response('', { status: 502 }))
    await expect(api('/api/products')).rejects.toMatchObject({ status: 502, message: UNREACHABLE_MESSAGE })
  })

  it('no response at all: status 0', async () => {
    mockFetch(new TypeError('Failed to fetch'))
    await expect(api('/api/products')).rejects.toMatchObject({ status: 0, message: UNREACHABLE_MESSAGE })
  })
})
