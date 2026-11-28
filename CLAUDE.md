# Shop: learning project

A learn-while-building online shop. The developer is new to React. Explanations matter as much as the code.
It follows the React Foundational roadmap. Main topics: **Redux Toolkit, infinite scrolling, TanStack (Query + Form),
Stripe Checkout**. Plus: all HTTP methods, routing, forms, Context, error boundaries, performance, testing.
Sister project for patterns: `~/Car-pooling-poc` (Pool). Compare with it when unsure.

## Git: hands off

- **Never run a git command that changes anything**: no `init`, `commit`, `add`, `rm`, `mv`, `checkout`, `switch`,
  `branch`, `stash`, `reset`, `restore`, `merge`, `rebase`, `cherry-pick`, `tag`, `push`, `pull`.
  The developer does all of these themselves.
- Read-only commands are fine: `git status`, `git diff`, `git log`, `git show`.
- To move or rename files, use plain `mv`.

## How to work with the developer

- Explain every action **before** doing it, in plain, simple words. Work in small steps.
- Build the simplest working version. Offer refinements, but don't build them unasked.
- **Don't over-engineer.** No helper, wrapper, file or folder until it's actually needed (used in a second
  place, or the code is hard to read without it).
- No teaching comments in components. Explanations go in the chat and the `LEARN*.md` files.
  Short comments that explain *why* (a server rule, a gotcha) are fine.
- **Every step ends with a `LEARN-NN-<topic>.md`** that explains all its concepts for a React beginner (what,
  why, the real code, gotchas, limits), plus a row in the `LEARN.md` index. Check its claims against the code.
- Show the server's own error messages, not invented ones.
- Install packages with `npx -y npm@11 install <pkg>`.
- Never stop or restart the developer's `npm run dev`.

## Stack

Vite, React 19, TypeScript, Tailwind v4, shadcn/ui (radix-nova, lucide icons), Redux Toolkit, TanStack Query v5,
TanStack Form, Zod v4, React Router, axios, Vitest, oxlint, Prettier.
Backend: a small Express server in `server/` with **in-memory data** (no database; a restart resets it).
Products are loaded once from DummyJSON at server start. Stripe runs in **test mode**; the secret key stays on the server.

## Commands

- `npm run check`: typecheck + lint + format check + tests. **Run it before saying a task is done.**
- `npm run dev`, `npm run build`, `npm test`, `npm run lint`, `npm run format`.
- Pre-commit hook (Husky + lint-staged, like Pool): oxlint + Prettier on staged files, then typecheck + tests.
- shadcn needs the Mac's certificates on the office network:
  `NODE_OPTIONS=--use-system-ca npx shadcn@latest add <name>`.

## Folder structure (like Pool; create folders only when first needed)

```
server/                    Express server: in-memory arrays, REST routes, Stripe
src/
  features/
    shop/<module>/         shopper modules: products (catalogue, product page), cart, checkout…
    admin/<module>/        admin-only modules: products
    shared/<module>/       pieces used by MORE than one role: products (schema, api, query hooks)
  pages/                   *Page.tsx: thin, hooks + feature components; admin/ = Admin*Page.tsx
  components/              shared UI: page.tsx (PageHeader), form.tsx;  components/ui/ = shadcn (generated)
  routes/                  AppRoutes.tsx: the route table (App.tsx only renders it + the Toaster)
  layouts/                 ShopLayout (header, footer)
  services/api/            the axios client: api(), ApiError, getErrorMessage; import from '@/services/api'
  store/                   Redux store.ts + typed hooks
  constants/               EVERY named constant: routes.ts (ROUTES), queryKeys.ts (QUERY_KEYS), storageKeys.ts,
                           products.ts (page size, grid, row height), format.ts (PRICE_FORMAT), messages.ts
  config/env.ts            the ONE place env variables are read (`env.appName`); names listed in .env.example
  lib/                     shared helpers (utils.ts has cn, format.ts, queryClient.ts)
```

Every module has the same inside:

```
<module>/
  api/<module>Schema.ts    Zod schemas + types (z.infer)
  api/<module>Api.ts       the request functions; nothing else calls URLs
  components/              the module's UI
  hooks/                   TanStack Query hooks (useXxx.ts)
  <module>.ts              the module's helpers, one file named after it (admin/products/products.ts)
  <module>Slice.ts         Redux slice, only for modules with client state (cart)
  __tests__/
```

### Rules for keeping roles and modules separate

- A module imports only from **itself** or from **shared places** (`@/components`, `@/lib`, `@/constants`,
  `@/services/api`, `@/store`, `@/config`, `@/features/shared`). Never from another module or role.
- If two roles need the same thing, move it to `features/shared/<module>/`.
- When two modules meet on one screen, the **page** combines them (e.g. `ProductPage` passes `AddToCartButton`
  into `ProductDetails` through its `actions` prop).
- Inside a module use relative imports; between folders use the `@/` alias.
- Show errors with `getErrorMessage(error)`, never `error.message` (a bug's technical text must not reach users).
- Page titles use `PageHeader`.
- Env values go in `.env` (listed in `.env.example`), read only through `src/config/env.ts`.

## State: where data lives

- Server data (products, orders) → **TanStack Query**. Never copy server data into Redux.
- Client state shared across the app (cart, UI preferences) → **Redux Toolkit**.
- One component → `useState`. Page, filters → URL. Form input → TanStack Form. Theme → Context.
- Redux: `createSlice`, typed `useAppSelector` / `useAppDispatch`, derived values as selectors,
  side effects (e.g. saving the cart) in the listener middleware, not in components.
- **Every named constant lives in `src/constants/`** (the server's in `server/constants.ts`), whatever it is: keys,
  paths, sizes, class strings, messages, formatters. No file defines its own. Query keys in `queryKeys.ts`, page paths
  in `routes.ts`, `localStorage` keys in `storageKeys.ts`; others in a file named after their topic.
- Mutations invalidate the affected keys in `onSettled`.

## Zod and forms

- Every API response is described with Zod; types come from `z.infer`.
- Forms use TanStack Form with `validators: { onDynamic: xSchema }` and `revalidateLogic()` (like Pool).

## UI: always shadcn + Tailwind

- Use shadcn components; add missing ones with the shadcn command above. No raw HTML controls when one exists.
- Style only with Tailwind classes; no inline `style`, no CSS files besides `src/index.css`.
- Semantic tokens (`bg-card`, `text-muted-foreground`), `flex`/`grid` + `gap-*` (never `space-*`), `size-*`, `cn()`.
- Icons in buttons: `data-icon="inline-start|inline-end"`. A loading button = `Loader2` spinner + `disabled`.
- Follow the project's `shadcn` skill (`.claude/skills/shadcn`).
- Money: `Intl.NumberFormat` (USD for DummyJSON prices).

## React and TypeScript style

- Props: `type XProps = Readonly<{ … }>`. Static config goes in `@/constants` (see State).
- No `any`; use `unknown` and narrow it.
- Pure functions get Vitest tests next to them in `__tests__/`.
- Prettier (no semicolons, single quotes, width 120), oxlint clean.
