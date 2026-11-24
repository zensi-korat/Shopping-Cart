# LEARN 03: routing with React Router (step 4)

Files: `src/constants/routes.ts`, `src/App.tsx`, `src/layouts/ShopLayout.tsx`, `src/pages/*`, `src/main.tsx`.

## 1. What "client-side routing" means

There is only one HTML page (`index.html`). When you click a link, React Router:

1. changes the URL in the address bar (with the browser's History API, **no** page reload),
2. finds the `<Route>` whose `path` matches the new URL,
3. renders that route's component.

The page never reloads, so the cache, the cart and the scroll state survive navigation. Back / forward
buttons still work, because the browser history is updated.

**Refreshing on `/products/2`** asks the *server* for `/products/2`. Vite's dev server answers every unknown
path with `index.html`, and then React Router reads the URL and shows the right page. A production host
needs the same rule ("serve `index.html` for every path"), otherwise a refresh gives the host's own 404.

## 2. `BrowserRouter`

```tsx
// main.tsx
<BrowserRouter>
  <App />
</BrowserRouter>
```

A **provider**: everything inside it can use `Link`, `useParams`, `useNavigate`… Without it those throw an error.

## 3. `ROUTES`: every path in one place

```ts
export const ROUTES = {
  home: '/',
  product: '/products/:id',
  cart: '/cart',
  admin: { products: '/admin/products' },
} as const
```

- Every `path=`, `to=` and `navigate()` uses `ROUTES.xxx`, never a typed string. Renaming a URL = one change.
  A typo (`ROUTES.prodcut`) is a **type error**, whereas a typo in a string (`'/prodcts'`) silently breaks.
- **`as const`** makes the values exact and read-only: the type of `ROUTES.product` is `'/products/:id'`, not
  just `string`. React Router uses that to know the route has an `id` param.

## 4. The route list and nested routes

```tsx
// App.tsx
<Routes>
  <Route element={<ShopLayout />}>                         {/* layout route: no path */}
    <Route path={ROUTES.home} element={<HomePage />} />
    <Route path={ROUTES.product} element={<ProductPage />} />
    <Route path={ROUTES.cart} element={<CartPage />} />
    <Route path={ROUTES.admin.products} element={<AdminProductsPage />} />
    <Route path="*" element={<NotFoundPage />} />
  </Route>
</Routes>
```

- `<Routes>` picks the **one best match** for the current URL.
- A `<Route>` **inside** another `<Route>` is a **nested route**. The outer one here has **no `path`**: it's a
  **layout route**. It always renders `ShopLayout`, and the matched inner page appears where the layout puts
  **`<Outlet />`**.
- So the header is written **once**, and every page gets it.

```tsx
// ShopLayout.tsx (simplified)
<header>…logo, nav, cart…</header>
<main>
  <Outlet />    {/* HomePage, ProductPage, … appear here */}
</main>
```

## 5. Route params: `:id`

```tsx
// building the link (HomePage / ProductCard)
<Link to={generatePath(ROUTES.product, { id: String(product.id) })}>   // → "/products/2"

// reading it (ProductPage)
const { id } = useParams()    // "2"  (always a string, or undefined)
```

- `:id` in the path means "any value here, call it `id`".
- **`generatePath`** fills the params in. It's type-checked: forgetting `id` is an error.
- **`useParams()`** reads them. Values are **strings**: convert with `Number(id)` when you need a number.

## 6. `Link` and `NavLink`

- **`<Link to=…>`** renders a real `<a href>` (right-click → open in new tab works), but a normal click is caught
  by React Router: no reload. A plain `<a href>` would reload the whole app and lose all state.
- **`<NavLink>`** is a `Link` that knows whether it's the **current page**. Then it adds
  `aria-current="page"` (and the class `active`). We style that with one Tailwind class:

```tsx
<Button variant="ghost" size="sm" asChild className="aria-[current=page]:bg-muted">
  <NavLink to={item.to} end>{item.label}</NavLink>
</Button>
```

- `aria-current="page"` also tells screen readers "you are here".
- **`end`**: without it, a NavLink is active for its path **and every path below it**. `/` is "below" everything,
  so "Products" would stay highlighted on `/admin/products`. `end` = "only exactly this path".

## 7. The 404 page

`<Route path="*" …>` matches **any** URL that no other route matched. It's inside the layout route, so the 404
page still has the header. React Router ranks routes by how specific they are, so `*` is only used when nothing
else fits; its position in the list doesn't matter.

## 8. Static config outside components

```tsx
const NAV_ITEMS = [
  { to: ROUTES.home, label: 'Products' },
  { to: ROUTES.admin.products, label: 'Admin' },
]
```

It never changes, so it lives **outside** the component: it's created once, not on every render, and the JSX
just maps over it. Adding a nav item = adding one line.

## 9. Pages vs features

- `src/pages/*Page.tsx`: one per route, **thin**. A page only puts feature components together
  (`HomePage` = a heading + `<ProductList />`).
- `src/features/<module>/`: the real work (data, hooks, components) for one area of the shop. See LEARN 04.

## 10. Still to come

- **Query params** (`/?category=beauty`): for filters, read with `useSearchParams`. They belong in the URL so a
  filtered page can be shared, bookmarked, and survives refresh.
- **`useNavigate()`**: navigating from code (e.g. after a successful checkout).
- **`lazy()` routes**: loading a page's code only when it's first visited (code splitting).
