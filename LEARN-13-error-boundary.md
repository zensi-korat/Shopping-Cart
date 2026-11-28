# LEARN 13: Error Boundary (step 10c)

Files: `src/layouts/ShopLayout.tsx` (the boundary), `src/components/page.tsx` (`PageError`, the fallback),
`package.json` (`react-error-boundary`).
Pattern copied from Pool: `~/Car-pooling-poc/src/layouts/DashboardLayout.tsx` and `src/components/PageError.tsx`.

Nothing looks different until a page crashes. Then, in place of a blank white screen, you get a message and a
**Try again** button, and the header and footer still work.

---

## 1. The problem: one bug, blank page

When a component throws an error **while drawing** (rendering), React can't finish the screen. Its answer is to
remove **the whole app** from the page. The user sees white: no header, no links, no way out except the address bar.

A typical cause is a bug like this, in any component:

```tsx
<span>{product.price.toFixed(2)}</span>   // crashes if price is ever missing
```

## 2. What an Error Boundary does

An Error Boundary is a wrapper component. If anything **inside** it throws while drawing, it catches the error and
draws a **fallback** in place of that part only. Everything outside keeps working.

```
ShopLayout
  header            ← keeps working (cart, theme button, links)
  <ErrorBoundary>
    <Outlet />      ← the current page; a crash here shows PageError
  </ErrorBoundary>
  footer            ← keeps working
```

Think of it as a fuse box: one blown fuse turns off one room, not the whole house.

## 3. Why a package (`react-error-boundary`)

React only lets **class components** be error boundaries. There is no hook for it, even in React 19. Written by hand
it looks like this:

```tsx
class ErrorBoundary extends Component<Props, { error: unknown }> {
  state = { error: null }
  static getDerivedStateFromError(error: unknown) {
    return { error }   // "an error happened below me": remember it, then draw the fallback
  }
  render() {
    return this.state.error ? <Fallback /> : this.props.children
  }
}
```

The project has no other class components, and getting the reset logic right takes more code. `react-error-boundary`
is that class, already written and tested, with a friendly API. Pool uses the same package the same way.

## 4. The boundary in `ShopLayout.tsx`

```tsx
<main …>
  {/* A page that crashes while drawing shows PageError; header and footer keep working. Opening another
      page clears it. */}
  <ErrorBoundary FallbackComponent={PageError} resetKeys={[pathname]}>
    <Outlet />
  </ErrorBoundary>
</main>
```

- **Around `<Outlet />`**, which is where React Router draws the current page. So every page (shop and admin) is
  protected by this one boundary.
- **`FallbackComponent={PageError}`**: the component to draw after a crash.
- **`resetKeys={[pathname]}`**: "when any value in this list changes, forget the error and draw the children again".
  `pathname` is the URL path (`/`, `/cart`, …); `ShopLayout` already read it for scrolling to the top. So after a
  crash, clicking **Shop** or **Cart** in the header just opens that page. No reload needed.

## 5. The fallback: `PageError` in `components/page.tsx`

```tsx
// Shown by the ErrorBoundary in ShopLayout when a page crashes while drawing.
export function PageError({ error, resetErrorBoundary }: Readonly<FallbackProps>) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>This page couldn't be shown</AlertTitle>
      <AlertDescription>{getErrorMessage(error)} The rest of the shop still works.</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={resetErrorBoundary}>
          <RotateCcw data-icon="inline-start" />
          Try again
        </Button>
      </AlertAction>
    </Alert>
  )
}
```

- The boundary passes two props (their type is `FallbackProps`):
  - `error`: whatever was thrown.
  - `resetErrorBoundary`: a function that clears the error and draws the page again.
- **`getErrorMessage(error)`, not `error.message`** (project rule). A crash is a bug in **our** code, so
  `getErrorMessage` returns *"Something went wrong. Please try again."* and never technical text like
  `Cannot read properties of undefined (reading 'toFixed')`. (Pool shows `error.message`; Shop is stricter.)
- **Try again** helps when the problem was a one-off. If the bug is still there, the page crashes again and the
  fallback comes back. That's expected.
- It lives next to `PageHeader` because both are page-level pieces; no new file was needed.

## 6. What a boundary does NOT catch

Only errors thrown **while drawing** (rendering, and React's lifecycle code). Not these:

| Kind of error | Example | Who handles it in this project |
|---|---|---|
| Event handlers | a bug inside `onClick` | nothing breaks on screen; the error goes to the console |
| Async code | a failed `fetch`, `setTimeout` | TanStack Query: `error` state + the Alert with Retry, or a toast for mutations |
| The boundary's own parents | a bug in `ShopLayout` itself | nothing; it sits outside the boundary (you'd need another boundary higher up, in `App`) |

That's why a server error ("Product 7 not found") still shows the normal error Alert of that page and never
`PageError`: TanStack Query **returns** errors as state, it doesn't throw them.

## 7. How to see it working

1. Open `src/pages/CartPage.tsx` and add this as the **first line inside** `CartPage()`:
   ```tsx
   throw new Error('Test crash')
   ```
2. Open the cart. The header and footer stay; the page area shows **"This page couldn't be shown"**.
3. Click **Shop** in the header: the catalogue opens normally (`resetKeys`).
4. In dev, the browser console also shows the error with the component stack, so you, the developer, can see what
   broke. Users only see the friendly sentence.
5. **Remove the `throw` line again.**

## 8. Limits

- **One boundary for all pages.** A crash in one small part (say, the reviews on a product page) replaces the whole
  page. You can add more boundaries closer to risky parts later.
- **The layout is unprotected.** A bug in `ShopLayout` (or above it) still gives a blank page. A second boundary
  around `<AppRoutes />` in `App.tsx` would cover that.
- **No error reporting.** Real apps send the error to a service (Sentry, etc.) from the boundary's `onError` prop.
