# LEARN 05: the product page, `useQuery` and prefetch (step 6)

Files: `src/pages/ProductPage.tsx`, `features/shop/products/components/ProductDetails.tsx`,
`features/shared/products/hooks/useProduct.ts`, `features/shared/products/api/productsApi.ts` (`getProduct`),
`src/constants/queryKeys.ts` (`detail`), `src/lib/format.ts` + its test, `src/layouts/ShopLayout.tsx` (scroll).

## 1. `useQuery`: one piece of server data

The list used `useInfiniteQuery` (many pages). One product is a plain `useQuery`:

```ts
useQuery({
  queryKey: ['products', 'detail', 5],
  queryFn: ({ signal }) => getProduct(5, signal),
})
// → { data, error, isPending, isFetching, refetch, … }   (same flags as LEARN 04, §9)
```

## 2. A key that depends on a value

```ts
detail: (id: number) => ['products', 'detail', id],
```

- The key is a **function**, because each product needs its **own** cache entry. Product 5 and product 7 are
  different data, so they get different keys.
- Open product 5, go back, open it again within 30 s (`staleTime`) → shown instantly, no request.
- It still starts with `'products'`, so `invalidateQueries({ queryKey: QUERY_KEYS.products.all })` (step 8,
  after an admin edit) marks the list **and** every product page as stale.

## 3. `queryOptions()`: key + request written once

```ts
export function productQueryOptions(id: number) {
  return queryOptions({
    queryKey: QUERY_KEYS.products.detail(id),
    queryFn: ({ signal }) => getProduct(id, signal),
  })
}

export function useProduct(id: number) {
  return useQuery(productQueryOptions(id))
}
```

Two places need the **same** key and request: the page (`useProduct`) and the card's prefetch. If they were
written twice and one changed, the prefetch would fill a cache entry the page never reads.
`queryOptions()` is just a typed helper: it returns the same object, but TypeScript then knows the data type
everywhere the options are used (including `queryClient.getQueryData(…)`).

## 4. Prefetching: load before the click

```tsx
const queryClient = useQueryClient()
const prefetch = () => void queryClient.prefetchQuery(productQueryOptions(product.id))

<Link to={…} onMouseEnter={prefetch} onFocus={prefetch}>
```

- **`useQueryClient()`** gives a component the `queryClient` from `<QueryClientProvider>` (main.tsx).
- **`prefetchQuery`** fetches and stores the result in the cache, **without** a component using it yet.
  It returns nothing useful (no data, never throws), so the call is fire-and-forget (`void`).
- Hovering takes the user a few hundred ms before clicking; the request (500 ms fake delay) is already running.
  Often the page opens with **no skeleton at all**.
- It respects `staleTime`: hovering the same card again within 30 s does **not** send another request.
- **`onFocus`**: keyboard users (Tab key) get the same speed-up. Touch screens have no hover, so they just load
  normally on tap.

**Try it:** open the Query Devtools, hover a card (don't click): `["products","detail",5]` appears. Then click:
no skeleton.

## 5. The string-vs-number trap

```tsx
const { id } = useParams()                  // "5"   (URL params are ALWAYS strings)
<ProductDetails id={Number(id)} />          //  5
```

Keys are compared **by value, including the type**: `['products','detail','5']` and `['products','detail',5]`
are **different** cache entries. The card prefetches with `product.id` (a number), so the page must use a number
too, or the prefetch is wasted and you'd see the skeleton every time.

`Number('abc')` is `NaN` → the request goes to `/api/products/NaN` → the server answers 404 → "Product not found".
So a bad URL needs no special code.

## 6. 404 is not a crash

```tsx
if (isPending) return <ProductDetailsSkeleton />
if (error instanceof ApiError && error.status === 404) return <NotFound … />   // expected: wrong link
if (!product) return <Alert … Retry />                                          // unexpected: server/network
return <the product />
```

- A **404** is an expected answer ("this doesn't exist"); retrying won't help, so: a calm message + a way back,
  no red alert, no Retry. (`retry` in the query client already skips 4xx, so it's shown at once.)
- **Anything else** (server down, 500) might work on a second try: red alert + Retry.
- `instanceof ApiError` **narrows** the type: inside that `if`, TypeScript knows `error` has `.status`.
- The heading is the **server's own message** (`error.message`), and our text below only adds a hint.

## 7. Showing data: small UI choices

- **Badges** (`<Badge variant="secondary">`): the category, and the stock: `79 in stock` (outline) or
  `Out of stock` (destructive). A ternary `condition ? <A /> : <B />` picks one of two elements.
- **`md:grid-cols-2`**: image and text side by side on wider screens, stacked on phones.
- **`BackButton`**: used twice in the file (product view and 404), so it's a small component in the same file.

## 8. `formatPrice` in `src/lib/format.ts`

The price is now shown in **two** modules' components (list card and detail page; the cart will be a third).
That's the moment a shared helper earns its own file, not before. `Intl.NumberFormat` is created once at
module level; `formatPrice(9.5)` → `'$9.50'`.

## 9. The first test

```ts
// src/lib/__tests__/format.test.ts
describe('formatPrice', () => {
  it('shows dollars with two decimals', () => {
    expect(formatPrice(9.5)).toBe('$9.50')
  })
})
```

- **`describe`** groups tests about one thing; **`it`** is one test case with a readable sentence;
  **`expect(actual).toBe(expected)`** is the check. If it doesn't match, Vitest shows both values.
- Pure functions (same input → same output, no side effects) are the easiest code to test.
- `npm test` runs every `*.test.ts(x)` under `src/`. The `--passWithNoTests` flag is gone: now there are tests.

## 10. Scroll position between pages

The browser keeps the scroll position on a client-side navigation (it isn't a real page load). Click a card far
down the list and the product page would open scrolled down. Fix in `ShopLayout`:

```tsx
const { pathname } = useLocation()
const navigationType = useNavigationType()     // 'PUSH' (link click), 'REPLACE', or 'POP' (back/forward)

useEffect(() => {
  if (navigationType !== 'POP') window.scrollTo(0, 0)
}, [pathname, navigationType])
```

- **`useLocation()`**: the current URL. The effect re-runs whenever the path changes.
- **Back/forward is `'POP'`**: we leave the scroll alone, so the browser can return you to where you were in the
  list (the products are still in the cache, so the page is tall enough to scroll back).
- The "All products" button is a normal link (`PUSH`), so it starts the list at the top. The browser's Back button
  keeps your place.

## 11. Possible refinements (not built)

- **Seed the detail from the list cache** (`initialData` from `["products","list"]`): the list already has every
  field, so the page could show instantly even without hovering.
- **Prefetch with a small delay**, so quickly moving the mouse across many cards doesn't start many requests.
