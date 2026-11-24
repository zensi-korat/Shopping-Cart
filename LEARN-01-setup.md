# LEARN 01: project setup and tooling (steps 1–2)

What every tool in the project does, how the app starts, and the problems we hit while setting it up.

## 1. Vite: the dev server and the bundler

We created the project with `npx create-vite@latest shop-learn --template react-ts`.

Vite does two jobs:

| Command | What Vite does |
|---|---|
| `npm run dev` | starts a **dev server** (http://localhost:5173). It turns `.tsx` into JavaScript the browser understands, on the fly. When you save a file, the page updates without a reload (**HMR**, Hot Module Replacement), and state is often kept. |
| `npm run build` | creates the **production** version in `dist/`: all files combined and minified (spaces and long names removed) into a few small files. `tsc -b` runs first, so a type error stops the build. |
| `npm run preview` | serves `dist/` locally, to try the production version. |

`vite.config.ts` holds Vite's settings: plugins (React, Tailwind), the `@/` alias, the `/api` proxy (see LEARN 02), and the Vitest settings.

## 2. How the app starts

```
index.html  →  <div id="root"></div> + <script src="/src/main.tsx">
main.tsx    →  createRoot(root).render(<App />)   React takes over the div
App.tsx     →  the routes (LEARN 03) → pages → components
```

- `index.html` is the **only** HTML page. Everything you see is drawn by React inside `<div id="root">`.
  This is a **Single Page Application (SPA)**.
- `main.tsx` also wraps the app in **providers** (components that give everything inside them access to
  something): `QueryClientProvider` (the data cache) and `BrowserRouter` (the URL).
- `import './index.css'` in `main.tsx` loads the styles once for the whole app.

### `<StrictMode>`

A development-only helper. It renders components **twice** and runs effects **twice** (mount → unmount → mount)
to reveal bugs like a missing effect cleanup. In production it does nothing. So if you see a `console.log`
printed twice in dev: that's StrictMode, not a bug.

## 3. `package.json`, `node_modules`, `package-lock.json`

- **`scripts`**: shortcuts you run with `npm run <name>`. `npm run check` runs four of them in a row.
- **`dependencies`**: packages the **app** needs (react, zod, express…).
- **`devDependencies`** (`-D`): tools only needed while **developing** (typescript, vite, prettier, vitest, `@types/*`).
- **`node_modules/`**: the downloaded packages. Never edit it, never commit it (it's in `.gitignore`).
  Delete it and run `npm install` to get it back.
- **`package-lock.json`**: the **exact** version of every package (and their packages). Commit it: everyone gets
  the same versions.
- **Version ranges**: `^5.1.1` = "5.1.1 or any newer 5.x". `~7.0.2` = "7.0.x only".
- **`"type": "module"`**: files use `import`/`export` (ES modules), not the old `require()`.
- `@types/express`, `@types/node`: packages with **only TypeScript types** for libraries written in plain JS.

## 4. TypeScript configuration

There are four `tsconfig` files, because the code runs in different places:

| File | Checks | Runs in |
|---|---|---|
| `tsconfig.app.json` | `src/` | the browser (knows `document`, `window`) |
| `tsconfig.node.json` | `vite.config.ts` | Node |
| `tsconfig.server.json` | `server/` | Node |
| `tsconfig.json` | nothing itself, it lists the three above (`references`) | |

`tsc -b` ("build mode") checks all three. `noEmit: true`: TypeScript only **checks**; Vite (or Node) does the running.

Useful options we have on:

- `noUnusedLocals` / `noUnusedParameters`: an unused variable is an error. Prefix with `_` to say "unused on
  purpose" (`(_req, res) => …`).
- `verbatimModuleSyntax`: type-only imports must say so: `import type { Product } from …`. They are removed
  from the JavaScript output.
- `erasableSyntaxOnly`: only TypeScript that can simply be **deleted** to get JavaScript (no `enum`). Needed for
  Node's type stripping (LEARN 02).

## 5. The `@/` alias

```ts
import { Button } from '@/components/ui/button'   // instead of '../../../components/ui/button'
```

`@` means `src/`. It must be taught to **two** tools, because each resolves imports on its own:

- **TypeScript** (for type checking and editor autocomplete): `"paths": { "@/*": ["./src/*"] }` in `tsconfig.app.json`
  (and in the root `tsconfig.json`, which is where shadcn's CLI looks).
- **Vite** (for actually loading the file): `resolve.alias` in `vite.config.ts`.

Rule: inside a feature module use relative imports (`../api/productsApi`); between folders use `@/`.

## 6. Tailwind CSS v4

You style with **utility classes** directly in JSX instead of writing CSS files:

```tsx
<div className="flex items-center gap-2 rounded-xl border p-4 text-sm text-muted-foreground">
```

- `flex`, `gap-2` (spacing between children), `p-4` (padding), `rounded-xl`, `text-sm`…
- Responsive prefixes: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4` = 2 columns on phones, 3 from 640px, 4 from 1024px.
- State prefixes: `hover:shadow-md`, `focus-visible:ring`, `aria-[current=page]:bg-muted`.
- v4 needs no config file: `@import "tailwindcss";` in `src/index.css` + the `@tailwindcss/vite` plugin.
  Tailwind scans your files and generates only the classes you use.

## 7. shadcn/ui

shadcn is **not** a package you import from. Its CLI **copies the component's source code into your project**
(`src/components/ui/button.tsx`). You own the code and can read or change it.

```bash
NODE_OPTIONS=--use-system-ca npx shadcn@latest add skeleton alert
```

- **`components.json`**: tells the CLI where to put files and which style to use (`radix-nova`: built on
  **Radix UI**, which handles accessibility: keyboard, focus, screen readers).
- **Theme tokens** in `src/index.css`: colours as CSS variables (`--background`, `--primary`, `--muted-foreground`…),
  with a second set under `.dark`. Use them through classes: `bg-card`, `text-muted-foreground`, `border`.
  Never raw colours like `text-gray-500`: tokens switch automatically in dark mode.
- **`cn()`** in `src/lib/utils.ts`: combines class names and resolves Tailwind conflicts
  (`cn('p-2', isBig && 'p-4')` → `'p-4'`).
- **Variants**: `<Button variant="outline" size="sm">`. Defined with `class-variance-authority` inside `button.tsx`.
- **`asChild`**: the Button's **styles** go onto its child instead of rendering a `<button>`:
  `<Button asChild><Link to="/cart">Cart</Link></Button>` = a real link that looks like a button.
- **Icons**: `lucide-react` (`<ShoppingCart />`). Inside a button: `data-icon="inline-start"`, no size class.

## 8. Code quality tools

| Tool | Job | Command |
|---|---|---|
| **TypeScript** | types are correct | `npm run typecheck` |
| **oxlint** | finds likely bugs and bad patterns (e.g. a hook called inside an `if`) | `npm run lint` |
| **Prettier** | formatting only: no semicolons, single quotes, width 120 (`.prettierrc.json`) | `npm run format` (fix) / `format:check` |
| **Vitest** | runs `*.test.ts(x)` files | `npm test` |

`npm run check` runs all four. Run it before calling anything done.
`.prettierignore` skips generated files (`src/components/ui`, `*.md`).
`--passWithNoTests` keeps `npm test` green until we write the first test.

## 9. Problems we hit (and what they teach)

1. **"unable to get local issuer certificate"** when shadcn downloaded its setup.
   The office network inspects HTTPS traffic with its own certificate. Your Mac trusts it; Node, by default,
   uses its own list and doesn't. `NODE_OPTIONS=--use-system-ca` tells Node to use the Mac's list.
   (npm itself worked because it has its own settings.)
2. **shadcn created a folder literally named `@`.** It reads the alias from the **root** `tsconfig.json`, which
   didn't have `paths` yet, so `@/components` was taken as a real folder name. Fix: add `paths` to the root
   tsconfig, move the files into `src/`.
3. **`'test' does not exist in type 'UserConfigExport'`.** npm had installed **Vitest 3**, which doesn't support
   **Vite 8**. Fix: `npm install -D vitest@^5`. Lesson: when types from two tools disagree, compare their versions.

## 10. Not set up (yet)

**Husky + lint-staged** (run checks automatically before each commit) need a git repository first.
Run `git init` yourself, then we can add them.
