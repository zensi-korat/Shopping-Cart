# LEARN 08: axios and the `services/api/` folder (step 8b)

Files: `src/services/api/` (`ApiError.ts`, `axiosClient.ts`, `index.ts`, `__tests__/client.test.ts`).
Pattern copied from Pool: `~/Car-pooling-poc/src/services/api/`.

The app works exactly as before. Only **how** `api()` sends requests changed: from the browser's `fetch` to
**axios**. Nothing that calls `api()` (`productsApi.ts`, `adminApi.ts`, the hooks) had to change.

```
productsApi.ts / adminApi.ts
  └─ api()                 services/api/axiosClient.ts    our function: options → axios, Zod check
       └─ http.request()   the axios instance             JSON, query string, timeout
            └─ interceptor turns any failure into an ApiError
                 └─ Vite proxy → Express server
```

---

## 1. What is axios?

A small library for HTTP requests. Under the hood it uses the same browser features as `fetch`
(`XMLHttpRequest` in the browser), but it does more of the routine work for you:

| Job | `fetch` (before) | axios (now) |
|---|---|---|
| Query string | build it with `URLSearchParams` | `params: { skip: 0, limit: 20 }`; `undefined` values left out |
| Send JSON | `JSON.stringify(body)` + set `Content-Type` yourself | `data: body` does both |
| Read JSON | `await response.json()` | already parsed: `response.data` |
| 4xx / 5xx | **doesn't throw**: you check `response.ok` | **throws** an `AxiosError` |
| Timeout | none built in | `timeout: 15_000` |
| Shared settings | repeat them on every call | one **instance** (`axios.create`) |
| Run code on every request / response | write a wrapper | **interceptors** |

Neither is "right". `fetch` needs no install; axios saves code and is very common in company projects (Pool
uses it). We switched to match Pool.

## 2. The instance: `axios.create`

```ts
export const http = axios.create({
  headers: { Accept: 'application/json' },
  timeout: 15_000,
})
```

An **instance** is a copy of axios with its own default settings. Every request made through `http` gets them.
That's better than changing the global `axios` object, which every library on the page shares.

- **No `baseURL`.** The browser calls `/api/...` on Vite (same address as the page), and the Vite proxy forwards
  it to Express (LEARN 02). Pool reads a `baseURL` from `.env` because its backend can live elsewhere; we
  don't need that yet.
- **`timeout`**: if the server hasn't answered after 15 s, axios gives up and throws. `fetch` would wait forever.

## 3. Interceptors: code that runs on every response

```ts
http.interceptors.response.use(
  (response) => response,          // 2xx: pass it through untouched
  (error: unknown) => {            // anything else: replace the error
    throw toApiError(error)
  },
)
```

An interceptor is a function axios calls **for every response** (there are request interceptors too). We use
one to translate axios's error into **our** `ApiError`, so the rest of the app never needs to know about axios.

Pool has more interceptors: one adds a CSRF header to every POST, and one refreshes the login when the server
says `401`. The shop has no login yet, so we left them out.

## 4. `toApiError`: one error type for the whole app

axios gives us an `AxiosError`. We look at it and decide:

| What happened | How we spot it | `ApiError` |
|---|---|---|
| request cancelled on purpose | `axios.isCancel(error)` | not converted; TanStack Query ignores it |
| no response at all (server down, offline, timeout) | `error.response` is missing | `status 0`, "Can't reach the server…" |
| Vite proxy answers `502` (Express is down) | `status === 502` | "Can't reach the server…" |
| server answered with `{ message }` | `data.message` is a string | **the server's own message** |
| server answered without a message | otherwise | "Request failed (…)" |

That's the same table as LEARN 04 §2. The **behaviour** is unchanged, so `ProductDetails` (`status === 404`)
and the retry rule in `lib/queryClient.ts` (`status === 0 || status >= 500`) still work.

`axios.isAxiosError(error)` is a **type guard**: inside the `if`, TypeScript knows `error` is an `AxiosError`,
so `error.response` is allowed. The `catch` value is `unknown` (no `any`), and we narrow it step by step.

## 5. `api()`: same signature as before

```ts
export async function api<T = unknown>(path: string, { method = 'GET', body, params, signal, schema }: ApiOptions<T> = {}) {
  const response = await http.request<T>({ url: path, method, data: body, params, signal })
  const data = response.status === 204 ? undefined : response.data
  if (!schema) return data as T
  // …Zod check, as before
}
```

- axios calls the body **`data`**; we keep calling it `body` so no caller has to change.
- **204 No Content**: axios gives back an empty string `''`, and we turn it into `undefined`.
- `signal` works the same way as before: TanStack Query aborts, axios throws a "cancel" error, and we pass it
  through untouched.
- `http.request<T>` only **labels** the type. It checks nothing. The **Zod** schema is what really checks it
  (LEARN 04 §4).

## 6. The folder and the barrel `index.ts`

```
src/services/api/
  ApiError.ts       the error class, option types, messages        (no axios here)
  axiosClient.ts    the axios instance, interceptor, api()
  index.ts          export { api, ApiError, ApiOptions }
  __tests__/client.test.ts
```

`index.ts` is a **barrel**: it re-exports what the rest of the app may use. Importing a folder means importing
its `index.ts`, so `import { api } from '@/services/api'` worked before (the file `api.ts`) **and** now (the
folder). That's why no other file changed.

`http` is **not** exported from the barrel. App code goes through `api()` only; the test imports `http` straight
from `../axiosClient`.

## 7. Testing the client without a server

```ts
beforeAll(() => {
  http.defaults.adapter = 'fetch'                  // route axios through the global fetch…
  http.defaults.baseURL = 'http://localhost:5173'  // …which in Node needs a full URL
})

mockFetch(json(404, { message: 'Product not found' }))   // vi.stubGlobal('fetch', fake)
await expect(api('/api/products/999')).rejects.toMatchObject({ status: 404, message: 'Product not found' })
```

- An **adapter** is the part of axios that actually sends the request. In Node it would use the `http` module;
  `'fetch'` makes it use `fetch`, which we replace with a fake (`vi.stubGlobal`) that returns any `Response` we
  want.
- `sentRequest(fake)` rebuilds what was sent, so we can check the URL, method, body and headers.
- The 10 tests cover success, Zod, params, JSON body, 204, server message, fallback message, 502 and "no response".

## Gotchas

- **axios throws for 4xx/5xx, `fetch` doesn't.** If you ever use raw `fetch` again, check `response.ok`.
- **`response.data`, not `response.json()`.** axios already parsed it.
- **Don't import `axios` in features.** Only `axiosClient.ts` knows about it; everything else uses `api()`. If
  you ever replace axios, that one file changes.
- **The instance's defaults are shared.** The test changes `http.defaults`, which is fine in a test file
  (Vitest runs each file in isolation), but don't do it in app code.

## Limits / next

- No auth interceptors (CSRF header, 401 → refresh) like Pool's: add them when the shop gets a login.
- No `env.ts` / `baseURL`: add it when the API moves to another address than the app.
- Pool also has `getErrorMessage()` (hides non-API error text from users) and `pageSchema()`; we'll add them when
  a second place needs them.
