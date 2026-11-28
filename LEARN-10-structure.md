# LEARN 10: the Pool folder structure (step 8d)

Files: `src/features/` (new role folders), `src/routes/AppRoutes.tsx`, `src/App.tsx`, `src/config/env.ts`,
`src/env.d.ts`, `.env.example`, `.gitignore`, `src/services/api/getErrorMessage.ts` (+ test), `src/components/page.tsx`,
`src/pages/ProductPage.tsx`, `features/shop/products/components/ProductDetails.tsx`, `.husky/pre-commit`,
`.lintstagedrc.json`, `.nvmrc`, `package.json` (`prepare`), `CLAUDE.md`.
Pattern copied from Pool: `~/Car-pooling-poc` (its `CLAUDE.md` → "Folder structure").

The app looks and works exactly as before. Only **where code lives** changed, plus four small Pool habits:
a route file, one env file, one error-message function, and one page-title component.

---

## 1. Why copy a folder structure?

A folder structure is a set of promises: "the request functions are always in `api/<module>Api.ts`", "every
page path is in `ROUTES`". When the promises hold, you find any file without searching, and a teammate who
knows Pool already knows Shop. Company projects work the same way: the structure is agreed once, and every
new feature follows it.

## 2. Role folders: `shop/`, `admin/`, `shared/`

Pool groups modules by **who uses them** (admin, driver, rider). Shop has two roles: the shopper and the
store admin.

```
src/features/
  shop/
    products/     components: ProductList (catalogue), ProductDetails (product page)
    cart/         cartSlice.ts, cart.ts, components: CartView, AddToCartButton
  admin/
    products/     products.ts (form helpers), api/, hooks/ (create, update, stock, delete), components/
  shared/
    products/     api/productsSchema.ts, api/productsApi.ts, hooks/useProducts.ts, hooks/useProduct.ts
```

**Why `shared/products`?** The admin table lists products with the same `useProducts()` hook as the
catalogue, and the edit form loads one product with `useProduct(id)`. Both roles need the schema and the
hooks, so they live in `shared`. Each role imports them from there.

Every module has the same inside: `api/`, `components/`, `hooks/`, one `<module>.ts` for helpers, `__tests__/`.
Modules only get the folders they need (shop/products started with only `components/`).

### Renamed files

The admin module is now named after what it manages (products), like Pool's `admin/rides/rides.ts`:

| Before | Now |
|---|---|
| `features/admin/admin.ts` | `features/admin/products/products.ts` |
| `features/admin/api/adminApi.ts` | `features/admin/products/api/productsApi.ts` |
| `features/admin/api/adminSchema.ts` | `features/admin/products/api/productsSchema.ts` |
| `features/admin/__tests__/admin.test.ts` | `features/admin/products/__tests__/products.test.ts` |
| `features/products/api/*`, `hooks/*` | `features/shared/products/api/*`, `hooks/*` |
| `features/products/components/*` | `features/shop/products/components/*` |
| `features/cart/*` | `features/shop/cart/*` |

Two files are called `productsSchema.ts` now (admin's holds the **form** schema, shared's holds the **product**
schema). That's fine: the folder tells them apart, and Pool does the same with its `rides` modules.

### The import rule

A module imports only from **itself** or from **shared places** (`@/components`, `@/lib`, `@/constants`,
`@/services/api`, `@/store`, `@/config`, `@/features/shared`). Never from another module.

Why so strict? If `admin` could import from `shop`, a change to the shop's product card could break the admin
table without anyone noticing. With the rule, each module can change freely; only `shared` needs care.

## 3. When two modules meet on one screen: the page combines them

The product page shows product details **and** the cart button. Before, `ProductDetails` imported
`AddToCartButton` straight from the cart module, which breaks the rule above. Now the **page** joins them:

```tsx
// src/pages/ProductPage.tsx
return <ProductDetails id={Number(id)} actions={(product) => <AddToCartButton product={product} />} />
```

```tsx
// features/shop/products/components/ProductDetails.tsx
type ProductDetailsProps = Readonly<{
  id: number
  // What the shopper can do with the loaded product (the page passes the cart button).
  actions: (product: Product) => ReactNode
}>
// …later, once the product has loaded:
{actions(product)}
```

`actions` is a **render prop**: a prop that is a **function returning JSX**. Why a function and not plain JSX
(`actions={<AddToCartButton … />}`)? Because the button needs the product, and only `ProductDetails` has it,
after its query has loaded. The page hands over "how to draw the actions"; `ProductDetails` calls it with the
product at the right moment.

Now `ProductDetails` knows nothing about the cart, and the cart knows nothing about products. Only the page
(whose job is to combine features) knows both.

## 4. `routes/AppRoutes.tsx`: the route table gets its own file

`App.tsx` held every `<Route>`. Now it only renders two things:

```tsx
export default function App() {
  return (
    <>
      <AppRoutes />
      <Toaster position="top-right" />
    </>
  )
}
```

The table moved unchanged to `src/routes/AppRoutes.tsx`. When route guards come (Pool has `routes/guards.tsx`
with `ProtectedRoute` and `RoleRoute`), they go in the same folder.

## 5. `config/env.ts`: one place for settings

**Environment variables** are settings that change per machine or per deploy (the app name, an API URL, a key).
Vite reads them from a `.env` file at the project root. Only names starting with `VITE_` reach the browser:

```ts
// src/config/env.ts
export const env = {
  appName: import.meta.env.VITE_APP_NAME || 'Basket & Co.',
}
```

- The header, the footer and the home page show `{env.appName}`. The name used to be typed in three places.
- `src/env.d.ts` tells TypeScript which `VITE_` names exist, so `import.meta.env.VITE_APP_NAME` is typed.
- `.env.example` lists every variable name for a new developer. It is committed; the real `.env` is not
  (`.gitignore` now ignores `.env` and `.env.*` except the example, like Pool).
- **Gotcha:** everything in a `VITE_` variable is **public**: it's baked into the JavaScript the browser
  downloads. The Stripe secret key (step 9) goes in the **server's** env, never in a `VITE_` variable.
- **Limit:** the browser tab title is in `index.html`, which is plain HTML and can't import `env.ts`. It stays
  hard-coded there (Pool does the same).
- `||` (not `??`): an empty `VITE_APP_NAME=` falls back to the default too.

## 6. `getErrorMessage(error)`: one rule for error text

Before, 8 places showed `error?.message`. Now they call:

```ts
// src/services/api/getErrorMessage.ts
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  // Not an ApiError = a bug in our own code; don't show its technical text to users.
  return 'Something went wrong. Please try again.'
}
```

- An `ApiError` (every failed request becomes one, see LEARN 08) holds the **server's own message**, e.g.
  "Product 7 not found". It's shown as it is.
- Anything else is a **bug in our code**, e.g. `TypeError: Cannot read properties of undefined`. Users can't
  do anything with that text, so they get a plain sentence; the real error is still in the console and DevTools.
- `error: unknown` accepts anything, and `instanceof` narrows it (the "no `any`" rule).
- Tested in `services/api/__tests__/getErrorMessage.test.ts`.
- One exception stays: the 404 screen in `ProductDetails` reads `error.message` directly, because it has
  **already** checked `error instanceof ApiError`.

## 7. `PageHeader`: one component for page titles

Four pages repeated `<h1 className="text-3xl font-semibold tracking-tight">`. Now:

```tsx
<PageHeader title="Manage products">
  <Button asChild>…New product…</Button>
</PageHeader>
```

`children` is the optional right-hand side (buttons). It lives in `src/components/page.tsx`, the same file
as Pool's `PageHeader`. Pool's version also has a `description` prop; ours leaves it out until a page needs
it. The home page keeps its own large welcome `<h1>`, because it's a hero banner, not a page title.

## 8. The pre-commit hook: Husky + lint-staged

A **git hook** is a script git runs at a moment like "just before a commit". **Husky** installs hooks from
the `.husky/` folder; **lint-staged** runs commands on the **staged** files only (the ones in this commit).

```
# .husky/pre-commit
npx lint-staged      → oxlint --fix + prettier --write on staged .ts/.tsx; prettier on .json/.css/.html
npm run typecheck    → the whole project must still compile
npm test             → all tests pass
```

If any line fails, the commit is stopped, so broken code never lands in the history.

- `"prepare": "husky"` in `package.json`: npm runs `prepare` after every `npm install`, which switches the
  hook on for everyone who clones the project.
- **Shop isn't a git repo yet**, so `husky` printed `.git can't be found`. After you run `git init`, run
  `npm run prepare` once (or any `npm install`) and the hook works.
- `.nvmrc` says `24`: the Node version the project expects (`nvm use` switches to it). Your shell currently runs
  Node 23.8.

## 9. What stayed different from Pool, on purpose

| Pool | Shop | Why |
|---|---|---|
| Zustand stores in `stores/` | Redux in `store/` | Redux Toolkit is one of Shop's main topics |
| `ConfirmDialog` shared component | `AlertDialog` used directly | used in one place only; extract it when a second place needs it |
| `hooks/` (shared hooks) | none yet | no hook is shared yet |
| `LEARN-<topic>.md` | `LEARN-NN-<topic>.md` | Shop's notes are numbered in build order |
| `routes/guards.tsx` | none | no login or roles yet |

## Check yourself

1. The admin wants a product's reviews, and the shop already has a `useReviews` hook in `shop/products`. Where
   should the hook move, and why?
2. Why does `ProductDetails` take `actions` as a **function** instead of a ready `<AddToCartButton />`?
3. Why must the Stripe secret key never be a `VITE_` variable?
