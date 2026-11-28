# LEARN 04: the catalogue, data fetching and infinite scroll (step 5)

How a product gets from the server onto the screen, layer by layer:

```
ProductList (UI)                features/shop/products/components/ProductList.tsx
  └─ useProducts()              features/shared/products/hooks/useProducts.ts       TanStack Query
       └─ getProducts()         features/shared/products/api/productsApi.ts         which URL, which schema
            └─ api()            services/api.ts                              fetch + errors + Zod
                 └─ fetch('/api/products?limit=20&skip=0')
                      └─ Vite proxy → Express server (LEARN 02)
```

Each layer has one job, so each one stays small and can be changed on its own.

---

## Part A: talking to the server

### 1. `fetch` basics

`fetch` is the browser's built-in function for HTTP requests. It returns a **Promise** of a `Response`.

```ts
const response = await fetch('/api/products?limit=20', { method: 'GET', signal })
response.ok        // true for 200–299
response.status    // 200, 404, 500…
await response.json()   // read the body and parse it as JSON (also async)
```

**The trap:** `fetch` only throws when **no response** arrives (offline, server down, request cancelled).
A `404` or `500` is still a "successful" fetch. You must check `response.ok` yourself.

### 2. Our `api()` function (`src/services/api.ts`)

> **Update (LEARN 08):** `api()` now uses **axios** and lives in `src/services/api/`. It still does everything
> below and behaves the same way; LEARN 08 shows how axios handles each part.

Every request in the app goes through `api()`. It:

1. **builds the query string** from `params`: `{ limit: 20, skip: 0 }` → `?limit=20&skip=0`
   (`URLSearchParams` encodes special characters; `undefined` values are left out),
2. **sends JSON** when there is a `body` (`JSON.stringify` + the `Content-Type: application/json` header),
3. **turns every failure into an `ApiError`**:

| What happened | `status` | `message` |
|---|---|---|
| no response at all (offline, server down) | `0` | "Can't reach the server…" |
| Vite proxy says `502` (our server is down) | `502` | "Can't reach the server…" |
| server answered `4xx/5xx` with `{ message }` | its status | **the server's own message** |
| server answered `4xx/5xx` without a message | its status | "Request failed (…)" |
| response has the wrong shape (Zod) | its status | "The server sent data in an unexpected format." (details in the console) |

4. returns `undefined` for **204 No Content** (there's no body to parse),
5. **checks the response with Zod** when a `schema` is passed, and returns the checked data, typed.

```ts
api('/api/products', { params, signal, schema: productsPageSchema })   // → Promise<ProductsPage>
```

The return type comes **from the schema** (generics: `api<T>` with `schema?: z.ZodType<T>`), so we never write
`api<ProductsPage>(…)` by hand.

### 3. `ApiError`: a custom error class

```ts
export class ApiError extends Error {
  readonly status: number
}
```

`extends Error` makes it a real error (it has `message` and a stack trace). The extra `status` lets other code
decide what to do: `error instanceof ApiError && error.status >= 500`. The query client uses exactly that to
decide whether to retry.

### 4. Why check responses with Zod?

TypeScript types disappear when the code runs; they can't check what the server **actually** sends. If the server
changed `price` to a string, TypeScript would never know, and you'd get `NaN` somewhere far away. Zod checks the
data **at the door**, so a wrong shape fails in one clear place.

```ts
export const productSchema = z.object({ id: z.number(), title: z.string(), price: z.number(), … })
export type Product = z.infer<typeof productSchema>   // the type comes FROM the schema, never written twice
```

(The server has its own copy of the schema. In a real project the backend is a different codebase, so the
frontend describes what *it* expects.)

### 5. Cancelling requests: `AbortSignal`

TanStack Query gives every `queryFn` a `signal`. If the result is no longer needed (you navigated away), it
**aborts** the request. `fetch` then throws an `AbortError`; `api()` re-throws it untouched (it's not a real
failure) and TanStack Query ignores it.

---

## Part B: TanStack Query

### 6. Server state vs client state

| | Server state | Client state |
|---|---|---|
| Example | products, orders | the cart, "is the menu open", the theme |
| Lives | on the server; we have a **copy** | only in the browser |
| Can go **stale** (out of date)? | yes, someone else may change it | no |
| Tool | **TanStack Query** | `useState`, Context, **Redux** (step 7) |

Fetching by hand with `useEffect` + `useState` means writing loading, error, caching, retrying, cancelling and
refetching yourself, for every request. TanStack Query does all of it.

### 7. The `QueryClient` and its cache (`src/lib/queryClient.ts`)

```ts
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) =>
        failureCount < 1 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
  },
})
```

- **One** client = **one cache** for the whole app, shared with `<QueryClientProvider client={queryClient}>`
  in `main.tsx`.
- **`staleTime`** (30 s here, default `0`): how long cached data counts as **fresh**. Fresh data is shown and
  **not** refetched. After that it's **stale**: still shown instantly, but refetched in the background when the
  component mounts again, the window regains focus, or the network reconnects.
- **`gcTime`** (default 5 min): how long data **nobody is using** stays in the cache before it's deleted
  ("garbage collected"). Go to the cart and come back within 5 min → the products appear instantly from the cache.
- **`retry`**: by default TanStack Query retries 3 times. We retry **once**, and only if it might help:
  no connection (`0`) or a server error (`5xx`). A `404` would fail the same way again.

### 8. Query keys (`src/constants/queryKeys.ts`)

```ts
export const QUERY_KEYS = {
  products: {
    all: ['products'],
    list: ['products', 'list'],
  },
} as const
```

- The **key** is the cache's address for a piece of data. Same key = same cached data, shared by every
  component that uses it (and **deduplicated**: two components asking at once → one request).
- Keys are **arrays**, matched by **prefix**: `invalidateQueries({ queryKey: ['products'] })` marks
  `['products', 'list']` **and** a future `['products', 42]` as stale. That's why keys go from general to specific.
- If a query depends on a value (a filter, an id), the value **must** be in the key: `['products', id]`.
  Change the value → new key → new cache entry → new request.
- All keys live in one file, so it's easy to see what invalidates what.

### 9. The status flags

| Flag | True when |
|---|---|
| `isPending` | there is **no data yet** (first load). Show skeletons. |
| `isFetching` | **any** request is running, including a background refetch with data already shown |
| `isError` / `error` | the last request failed |
| `data` | the cached data (`undefined` until the first success) |
| `refetch()` | run the query again (our **Retry** button) |

Rule of thumb: `isPending` → skeleton. `isFetching` with data → maybe a small spinner, keep showing the data.

---

## Part C: infinite scroll

### 10. Offset paging

The server returns one "page" at a time: `GET /api/products?limit=20&skip=40` → products 41–60, plus `total`.
`skip` = how many to jump over ("offset").

### 11. `useInfiniteQuery` (`hooks/useProducts.ts`)

```ts
useInfiniteQuery({
  queryKey: QUERY_KEYS.products.list,
  queryFn: ({ pageParam, signal }) => getProducts({ skip: pageParam, limit: PRODUCTS_PAGE_SIZE }, signal),
  initialPageParam: 0,
  getNextPageParam: (lastPage) => {
    const nextSkip = lastPage.skip + lastPage.limit
    return nextSkip < lastPage.total ? nextSkip : undefined
  },
})
```

Unlike `useQuery` (one result), it keeps a **list of pages** under one key:

```ts
data = {
  pages: [ { products: [20], skip: 0, … }, { products: [20], skip: 20, … }, … ],
  pageParams: [0, 20, …],
}
```

| Option / result | Meaning |
|---|---|
| `pageParam` | what to ask for **this** page (here: the `skip`) |
| `initialPageParam: 0` | the first page starts at `skip=0` |
| `getNextPageParam(lastPage)` | after each page, work out the next `skip`. `undefined` = **no more pages** |
| `fetchNextPage()` | load the next page and **append** it to `pages` |
| `hasNextPage` | `getNextPageParam` returned something |
| `isFetchingNextPage` | the next page is loading ("Loading more…") |
| `isFetchNextPageError` | loading the next page failed (the pages before it are still there) |

The UI flattens the pages into one list: `data.pages.flatMap((page) => page.products)`.
(`flatMap` = `map`, then join the inner arrays into one array.)

### 12. `IntersectionObserver`: "is this element on screen?"

> Since step 10a the catalogue is virtualised and asks the virtualizer instead (LEARN-11, part 20). The
> observer is still the tool for lists that aren't virtualised.

A browser API that calls you back when an element enters or leaves the visible area. We put an empty-looking
`<div>` (the **sentinel**) after the last card and watch it:

```ts
const observer = new IntersectionObserver(
  ([entry]) => {
    if (entry.isIntersecting) void fetchNextPage()
  },
  { rootMargin: '400px' },
)
observer.observe(sentinel)
```

- `entry.isIntersecting` = the sentinel is visible.
- **`rootMargin: '400px'`** grows the "visible area" by 400 px, so loading starts **before** the user reaches the
  bottom and the next page is often there by the time they arrive.
- Much cheaper than listening to every `scroll` event and measuring positions yourself.
- `void` in front of a Promise says "I'm deliberately not awaiting this". Without it, a reader may think an
  `await` was forgotten.

### 13. `useRef`: getting the real DOM element

```tsx
const sentinelRef = useRef<HTMLDivElement>(null)
<div ref={sentinelRef} …>
sentinelRef.current   // the real <div> after React has rendered it, null before
```

A ref is a box that keeps a value across renders **without** causing a re-render when it changes. Here React
puts the DOM element in it, so the observer can watch it.

### 14. `useEffect`: connecting to something outside React

```ts
useEffect(() => {
  const sentinel = sentinelRef.current
  if (!sentinel || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return

  const observer = new IntersectionObserver(…)
  observer.observe(sentinel)
  return () => observer.disconnect()        // ← cleanup
}, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])   // ← dependencies
```

- An **effect** runs **after** React has updated the screen. It's for syncing with things outside React:
  browser APIs, timers, subscriptions.
- **Dependency array**: the effect runs again whenever one of these values changes. Every value from the
  component that the effect uses must be listed. Forgetting one means the effect keeps using an **old** value.
  (React's `exhaustive-deps` lint rule catches this; our oxlint config doesn't turn it on yet.)
- **Cleanup** (the returned function) runs **before the next run** and when the component **unmounts**.
  Without `disconnect()`, every re-run would add another observer, all calling `fetchNextPage` (a memory leak
  and duplicate requests). StrictMode's double-run in dev exists exactly to catch a missing cleanup.
- **The guard** (`if (…) return`): don't observe while a page is loading, when there are no more pages, or after a
  failed page. After a failure, the sentinel is still visible, so the observer would fire again at once → retry
  → fail → retry… an endless loop. Instead the user clicks **Retry**.
- How it keeps going: page loads → `isFetchingNextPage` turns `false` → the effect re-runs → a new observer → if
  the sentinel is still visible it fires immediately → next page. On a tall screen it fills the screen by itself.

---

## Part D: the UI

### 15. Every async screen has four states

```tsx
if (isPending) return <Skeletons />              // 1. loading: nothing to show yet
if (!data)     return <ErrorAlert + Retry />     // 2. error:   it failed and there's nothing cached
if (products.length === 0) return <Empty />      // 3. empty:   it worked, but there's nothing
return <Grid /> + <Sentinel />                   // 4. success
```

- These are **early returns**: each `if` handles one case and stops; the rest of the component only deals with
  the happy path.
- We check `!data` rather than `isError` for the full-page error: if a **later** page fails, `isError` is also
  true, but we still have products to show. Then only the bottom shows the error + Retry.
- **Skeletons** (grey placeholder boxes in the shape of the content) feel faster than a spinner and stop the layout
  jumping when the data arrives.
- The error shows **the server's message** (`error?.message`), not an invented one.

### 16. Lists and `key`

```tsx
{products.map((product) => <ProductCard key={product.id} product={product} />)}
```

`key` tells React which item is which between renders, so it updates only what changed. Use a **stable, unique
id** from the data. The index is OK only for lists that never reorder (the skeletons).

### 17. Small things in `ProductList.tsx`

- **`PRICE_FORMAT = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`**: formats `9.5` as
  `$9.50`. Created once, outside any component (creating a formatter is relatively slow). It lives in
  `src/constants/format.ts`; `formatPrice()` in `lib/format.ts` uses it.
- **`PRODUCT_GRID = '…'`** (in `src/constants/products.ts`): the same class string is used by the skeleton grid and
  the real grid.
- Since step 10 every named constant lives in `src/constants/` (CLAUDE.md), so `PRODUCTS_PAGE_SIZE` is there too.
- **`<img loading="lazy">`**: the browser downloads an image only when it's about to scroll into view.
- **`aspect-square object-contain`**: a square box; the image fits inside without being stretched.
- **Props type**: `type ProductCardProps = Readonly<{ product: Product }>`: `Readonly` = the component may not
  change its props.
- **Three components in one file**: `ProductCard` and `ProductCardSkeleton` are only used by `ProductList`,
  so they live next to it.

### 18. Helpers for learning

- **Fake delay** in the server (`setTimeout(next, 500)`): without it our local server answers in ~1 ms and you'd
  never see the skeletons or "Loading more…". A real server on the internet is slower.
- **React Query Devtools** (button bottom-right, only in dev): see every key, its data, and whether it's
  fresh/stale/fetching. Scroll and watch `pages` grow under `["products","list"]`.

---

## Part E: limits to know about

- **Offset paging can skip or repeat items.** If a product is **deleted** while you scroll, everything after it
  moves up one place, and `skip=40` now starts one item later → you miss one. If one is **added** at the start,
  you'd see one twice (and React warns about duplicate keys). **Cursor paging** ("give me 20 after id 57") avoids
  this. Fine for learning; good to know.
- **Thousands of cards** in the DOM get slow. **Virtualisation** (step 10a, LEARN-11) renders only the visible rows.
- **`refetch()` on an infinite query refetches every loaded page**, one by one, to keep them consistent.
