# LEARN 12: dark mode with React Context (step 10b)

Files: `src/lib/theme.ts` (new), `src/lib/__tests__/theme.test.ts` (new), `src/components/theme-provider.tsx` (new),
`src/main.tsx`, `src/layouts/ShopLayout.tsx` (the button), `src/components/ui/sonner.tsx` (toasts),
`package.json` (`next-themes` removed).

The header has a new 🌙 / ☀️ button. The first visit follows the computer's setting; a click switches the theme and
remembers it.

---

## 1. The problem: prop drilling

The theme is needed in several places: the header button (which icon to show) and the toasts (light or dark). With
props only, it would travel through every component in between, even ones that don't use it:

```
main → App → ShopLayout → header button     (needs it)
           → Toaster                        (needs it)
```

Passing a prop through components that only hand it on is called **prop drilling**. It's tiring, and every new
component in the chain has to remember to pass it along.

## 2. Context: a radio station

| Piece | Picture | Our code |
|---|---|---|
| `createContext()` | build the station | `ThemeContext` in `lib/theme.ts` |
| `<ThemeContext value={…}>` | the **transmitter**: everything inside it can listen | `ThemeProvider`, wrapped around the app |
| `useContext(ThemeContext)` | a **radio** in any component | our `useTheme()` hook |

Any component **inside** the provider, however deep, calls `useTheme()` and gets `{ theme, toggleTheme }`. When the
value changes, **every component that listens re-renders** with the new value.

## 3. Context or Redux?

| | Context | Redux Toolkit |
|---|---|---|
| Comes with | React itself | a library |
| Good for | small values that rarely change: theme, language, logged-in user | bigger, busier state: the cart |
| Extras | none | actions, devtools, middleware, selectors |
| Re-renders | every listener, whenever the value changes | only components whose selected slice changed |

That's the project rule: *Theme → Context, cart → Redux.* (Pool keeps its theme in a Zustand store; same idea,
different tool.)

## 4. `src/lib/theme.ts`: the station, the hook, the starting theme

```ts
export type Theme = 'light' | 'dark'

type ThemeContextValue = Readonly<{ theme: Theme; toggleTheme: () => void }>

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme() must be used inside <ThemeProvider>')
  return context
}
```

- **`'light' | 'dark'`**: only these two strings are allowed; `'drak'` is a type error.
- **`createContext(null)`**: `null` is what a component gets when there is **no** provider above it.
- **`useTheme()`** wraps `useContext`. Two wins: components import one short hook, and forgetting the provider gives a
  clear error message right away, not a confusing "cannot read properties of null" somewhere later.
- **Why not in the provider's file?** Fast refresh (the instant update in `npm run dev`) only works when a component
  file exports **only components**. oxlint warns about it (`react/only-export-components`). So the context and hook
  live here, the component in `components/theme-provider.tsx`.

```ts
// localStorage may hold anything (an old value, a typo), so only a real theme counts.
export function pickTheme(saved: string | null, systemIsDark: boolean): Theme {
  if (saved === 'light' || saved === 'dark') return saved
  return systemIsDark ? 'dark' : 'light'
}
```

A **pure function**: it gets the saved value and the computer's setting as inputs, and touches nothing outside. That
makes it easy to test (`lib/__tests__/theme.test.ts`): a saved choice wins; nothing saved (or junk like `'purple'`)
→ follow the computer.

## 5. `src/components/theme-provider.tsx`: the transmitter

```tsx
export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() =>
    pickTheme(localStorage.getItem(STORAGE_KEYS.theme), window.matchMedia('(prefers-color-scheme: dark)').matches),
  )

  useEffect(() => {
    // The dark colours in src/index.css switch on with a "dark" class on <html>.
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    localStorage.setItem(STORAGE_KEYS.theme, next)
    setTheme(next)
  }

  return <ThemeContext value={{ theme, toggleTheme }}>{children}</ThemeContext>
}
```

- **`children`**: whatever sits between `<ThemeProvider>` and `</ThemeProvider>`, here the whole app. `ReactNode` =
  "anything React can draw".
- **`useState(() => …)`**: a lazy initial value; the function runs only on the first render. It reads:
  - `localStorage.getItem(STORAGE_KEYS.theme)`: the choice from last time, or `null`. The key (`'shop-theme'`)
    lives in `src/constants/storageKeys.ts` with every other `localStorage` key.
  - `window.matchMedia('(prefers-color-scheme: dark)').matches`: `true` when the computer is in dark mode.
- **`useEffect`**: when `theme` changes, add or remove `dark` on `<html>` (`document.documentElement`).
  `classList.toggle('dark', true)` adds the class, `false` removes it. `<html>` is outside React's
  `<div id="root">`, so changing it is a side effect → `useEffect`.
- **`toggleTheme`**: work out the other theme, save it, update the state. Saving happens **only on a click**, so
  until you click, every visit follows the computer's setting.
- **`<ThemeContext value={…}>`**: React 19 lets you render the context itself as the provider. Older code (and many
  tutorials) write `<ThemeContext.Provider value={…}>`; it does the same thing.

### How the colours actually change

`src/index.css` already had both palettes (from step 8c):

```css
:root { --background: …cream…; --foreground: …brown…; … }
.dark { --background: …dark brown…; --foreground: …cream…; … }
@custom-variant dark (&:is(.dark *));
```

Classes like `bg-background` use `var(--background)`. When `<html>` gets `class="dark"`, the `.dark` block wins, every
variable gets its dark value, and the whole page changes colour at once. No component needed a single change.

## 6. `src/main.tsx`: switching the transmitter on

```tsx
<Provider store={store}>
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </BrowserRouter>
    …
```

Providers nest like layers of an onion: Redux → TanStack Query → Router → Theme → App. Each one's value reaches
everything inside it. `App` renders the routes **and** the `<Toaster />`, so both can use `useTheme()`.

## 7. `src/layouts/ShopLayout.tsx`: the button

```tsx
const { theme, toggleTheme } = useTheme()
…
<Button
  variant="ghost"
  size="icon"
  className="size-10"
  aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
  onClick={toggleTheme}
>
  {theme === 'dark' ? <Sun /> : <Moon />}
</Button>
```

- One line, `useTheme()`, and the layout has the theme: no props from `main.tsx` down.
- The button sits **after** the `<nav>`: switching the theme isn't navigation.
- `size-10` matches the height of the Shop and Cart buttons.
- The icon shows what a click **gives you** (moon → dark), and `aria-label` says it in words for screen readers,
  because an icon alone says nothing to them.

## 8. `src/components/ui/sonner.tsx`: toasts follow along

This shadcn file used `useTheme` from the **`next-themes`** library, but no `next-themes` provider was ever set up,
so the toasts always fell back to `"system"`. Now it imports **our** hook:

```tsx
import { useTheme } from "@/lib/theme"
…
const { theme } = useTheme()
…
<Sonner theme={theme} …
```

`theme` is already `'light' | 'dark'`, which Sonner accepts, so the old type cast is gone. shadcn's own dark-mode
guide for Vite does the same: point this import at your own provider. `next-themes` had no other users, so it was
uninstalled.

## 9. Gotchas

- **A component outside the provider** gets the `useTheme() must be used inside <ThemeProvider>` error. Everything
  under `<App />` is inside, so you'd only see it in a new test or a new root.
- **The value object is new on every render** (`{ theme, toggleTheme }`), and every listener re-renders when the value
  changes. Fine here: `ThemeProvider` only re-renders when the theme changes. For a context with busy data, that's
  where people reach for `useMemo` or for Redux.
- **`localStorage` keeps the choice per browser.** Another browser or a private window starts fresh.

## 10. Limits (possible refinements)

- **Flash on reload:** in dark mode, a reload can show the light colours for a moment, because the `dark` class is
  only added once React has run. Pool avoids it with a tiny script in `index.html` that adds the class before
  anything is drawn.
- **No "System" option:** after your first click, the site keeps your choice even if you change the computer's
  setting later. Pool offers Light / Dark / System in a menu.
