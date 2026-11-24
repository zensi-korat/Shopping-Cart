# LEARN: index

Notes for every step of the shop, in the order it was built. Read them in order; each one builds on the last.
The code is the source of truth: each note names the files it explains.

| File | Step | Concepts | Roadmap stage |
|---|---|---|---|
| [LEARN-01-setup.md](LEARN-01-setup.md) | 1–2 | Vite, how the app starts, StrictMode, package.json, tsconfig, `@/` alias, Tailwind, shadcn, oxlint, Prettier, Vitest | 01 Modules · 04 Project organization · 08 Build & environment |
| [LEARN-02-server.md](LEARN-02-server.md) | 3 | Express, in-memory data, GET / POST / PUT / PATCH / DELETE, status codes, Zod validation, middleware, Vite proxy | 05 HTTP fundamentals |
| [LEARN-03-routing.md](LEARN-03-routing.md) | 4 | client-side routing, `ROUTES`, layout + nested routes, `Outlet`, route params, `Link` / `NavLink`, 404 | 04 Routing & navigation |
| [LEARN-04-catalogue.md](LEARN-04-catalogue.md) | 5 | `fetch`, the `api()` client, `ApiError`, Zod responses, server vs client state, TanStack Query cache / keys / flags, `useInfiniteQuery`, `IntersectionObserver`, `useRef`, `useEffect` + cleanup, loading / error / empty states | 03 Lists & keys · 04 Hooks, effects · 05 Fetching, states · 06 Server state |
| [LEARN-05-product-page.md](LEARN-05-product-page.md) | 6 | `useQuery`, keys with params, `queryOptions`, prefetch on hover, string vs number keys, 404 vs error states, first Vitest test, scroll on navigation | 04 Route params · 05 Error states · 06 Caching · 07 Testing |
| [LEARN-06-redux-cart.md](LEARN-06-redux-cart.md) | 7 | client vs server state, Redux flow (action → reducer → selector), `createSlice`, Immer, `configureStore`, typed hooks, selectors and re-renders, middleware, listener middleware, `localStorage` + Zod, testing reducers | 06 Shared state · 06 State libraries · 07 Testing |
| [LEARN-07-admin-mutations.md](LEARN-07-admin-mutations.md) | 8 | `useMutation`, invalidation, `onSettled` vs per-call callbacks, PUT vs PATCH, optimistic update + rollback, TanStack Form + Zod, controlled inputs, number fields as strings, server errors, AlertDialog, toasts | 05 CRUD · 05 Forms & validation · 06 Mutations, optimistic updates |
| [LEARN-08-axios.md](LEARN-08-axios.md) | 8b | axios vs `fetch`, `axios.create` instance, interceptors, `AxiosError` → `ApiError`, timeout, the `services/api/` folder (like Pool), barrel `index.ts`, testing the client with a fake `fetch` | 05 HTTP fundamentals · 04 Project organization · 07 Testing |
| [LEARN-09-ui.md](LEARN-09-ui.md) | 8c | Impeccable (critique → fix → audit), theme tokens, `oklch`, WCAG contrast, self-hosted fonts, `focus-visible`, headings + `sr-only` + `role="status"`, `line-clamp`, matching skeletons, `formatCategory` | 02 Styling · 08 Accessibility |
| [LEARN-10-structure.md](LEARN-10-structure.md) | 8d | Pool folder structure, role folders (`shop` / `admin` / `shared`), module import rule, page combines modules, render prop, `routes/AppRoutes.tsx`, env variables + `config/env.ts`, `getErrorMessage`, `PageHeader`, Husky + lint-staged pre-commit hook, `.nvmrc` | 04 Project organization · 08 Build & environment |

## Coming next

| Step | Topic |
|---|---|
| 9 | Stripe Checkout, success / cancel pages |
| 10 | Context (theme), Error Boundary, `lazy()` routes, virtualisation, tests (React Testing Library + MSW) |

## Run the app

```bash
npm run server   # terminal 1: the API on http://localhost:3001
npm run dev      # terminal 2: the app on http://localhost:5173
```
