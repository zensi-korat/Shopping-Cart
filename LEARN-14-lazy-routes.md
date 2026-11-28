# LEARN 14: `lazy()` routes and `Suspense` (step 10d)

Files: `src/routes/AppRoutes.tsx` (the lazy pages), `src/layouts/ShopLayout.tsx` (the `Suspense` spinner).

The app works the same. The difference is in **what the browser downloads**: each page's code now arrives only when
someone opens that page.

---

## 1. The problem: one big file

Before this step, `npm run build` made **one** JavaScript file with the whole app in it:

```
dist/assets/index-….js   723 kB │ gzip: 223 kB
(!) Some chunks are larger than 500 kB after minification.
```

Every shopper downloaded the admin pages and the form library (TanStack Form) too, even though they never open
them. On a slow phone connection, every extra kB delays the first screen.

## 2. Code splitting

Cut the one big file into **chunks**, and download each chunk only when it's needed. Two React pieces do it:

| Piece | What it does | Picture |
|---|---|---|
| `lazy(() => import('…'))` | "load this component's code the first time it's drawn" | a book you order only when you want to read it |
| `<Suspense fallback={…}>` | "while lazy code is still downloading, show this" | the "your order is on its way" sign |

### Static vs dynamic `import`

```ts
import { CartPage } from '@/pages/CartPage'   // static: part of the main file, loaded at start
import('@/pages/CartPage')                     // dynamic: loaded while the app runs, returns a Promise
```

When Vite sees a **dynamic** `import('…')`, it puts that file (plus anything only it uses) in its own chunk.

## 3. `src/routes/AppRoutes.tsx`

```tsx
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Loaded only when first opened. lazy() needs a default export; our pages use named ones.
const ProductPage = lazy(() => import('@/pages/ProductPage').then((m) => ({ default: m.ProductPage })))
const CartPage = lazy(() => import('@/pages/CartPage').then((m) => ({ default: m.CartPage })))
const AdminProductsPage = lazy(() =>
  import('@/pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })),
)
…
```

Reading one line from the inside out:

1. `import('@/pages/CartPage')`: download the file when asked. The Promise gives the file's exports:
   `m = { CartPage: … }`.
2. `.then((m) => ({ default: m.CartPage }))`: repackage as `{ default: CartPage }`. `lazy()` only understands a
   **default** export, and our pages use **named** exports (`export function CartPage`), so this line converts.
3. `() => …`: it's a function, so **nothing downloads yet**. React calls it the first time `<CartPage />` is drawn,
   and only once; after that the code is in memory.
4. `lazy(…)`: returns a component you use exactly as before. The `<Route>` lines didn't change.

The constants live **outside** the component (static config, project rule). Calling `lazy()` inside a component would
make a brand-new component on every render, and React would throw the page away each time.

### Which pages are lazy, and why

| Page | Lazy? | Why |
|---|---|---|
| `HomePage` | no | the first page almost everyone sees; making it lazy would only add a wait |
| `NotFoundPage` | no | tiny; a separate chunk would cost more than it saves |
| `ProductPage`, `CartPage` | yes | not needed until you click into them |
| the 3 admin pages | yes | shoppers never open them, and they bring the form library |

## 4. `src/layouts/ShopLayout.tsx`: the `Suspense`

```tsx
<ErrorBoundary FallbackComponent={PageError} resetKeys={[pathname]}>
  <Suspense
    fallback={
      <div role="status" className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
        <span className="sr-only">Loading page…</span>
      </div>
    }
  >
    <Outlet />
  </Suspense>
</ErrorBoundary>
```

- **`Suspense` around `<Outlet />`**: while a lazy page's chunk is downloading, React draws the `fallback` in its place.
  Header and footer stay, because they are outside it.
- **The fallback**: a spinner, plus `role="status"` and an `sr-only` text so screen readers hear "Loading page…".
- **Inside the `ErrorBoundary`**: a chunk can fail to download (Wi-Fi drops, or a new deploy removed the old file). A
  failed `import()` throws, the boundary catches it, and `PageError` offers **Try again**. With the order flipped, a
  failed chunk would give the blank page from LEARN-13.

### When do you actually see the spinner?

- **Opening a lazy page directly** (typing `/cart` in the address bar, or reloading it): yes, briefly.
- **Clicking a link inside the app**: usually **not**. React Router wraps navigations in `startTransition`, which tells
  React "keep showing the current page until the next one is ready". So the old page stays a moment longer, then the
  new one appears. (The router's `useTransitions` option controls this; left unset, all router updates are
  transitions.)

## 5. The result

`npm run build` after this step:

| Chunk | Size (gzip) | Who downloads it |
|---|---|---|
| `index-….js` | 439 kB (134 kB) | everyone: React, router, Redux, Query, the layout, `HomePage` |
| `api-….js` | 156 kB (57 kB) | everyone: axios, Zod and our API code, which `HomePage` needs too |
| `ProductPage-….js`, `CartPage-….js` | about 4 kB each | only when opened |
| `AdminProductsPage-….js`, `ProductForm-….js`, … | about 122 kB together | only admins |

The home page went from **723 kB to about 595 kB** (223 → about 191 kB gzipped), about 18% less, and the "larger than
500 kB" warning is gone. Vite also made small **shared** chunks (like `productsApi-….js`) for code that two lazy pages
both use, so it's downloaded once.

Look for yourself: DevTools → **Network** → filter **JS**, reload the home page, then open the cart. `CartPage-….js`
appears only at that moment.

## 6. Gotchas

- **`lazy()` outside components only**, at the top of the file.
- **Default export required**, hence the `.then((m) => ({ default: m.X }))` for named exports.
- **Every lazy component needs a `Suspense` above it.** Ours is in `ShopLayout`, which wraps every page.
- **In dev (`npm run dev`) you barely notice anything**: files load from your own computer. Code splitting shows its
  value in `npm run build` and on a real network.

## 7. Limits (possible refinements)

- **The first click into a page waits for its chunk.** You can **preload** it, for example by calling the same
  `import('…')` when the mouse moves over a link (the same idea as the product prefetch on hover from LEARN-05).
- **The main file is still 439 kB.** Most of it is libraries every page needs (React, the router, Redux, TanStack
  Query). Splitting those further is a build-config topic, not a React one.
