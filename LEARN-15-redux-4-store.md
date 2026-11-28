# LEARN 15 · Redux lesson 4: the store (`store.ts`, `main.tsx`)

Files: `src/store/store.ts` (20 lines), the `<Provider>` in `src/main.tsx`. Previous:
[lesson 3, the slice](LEARN-15-redux-3-slice.md).

Lesson 3 wrote the **rules** (the slice). This lesson builds the **bank** that uses them: the **store**. It also adds
the **auto-save**, and connects the store to React.

---

## 1. The whole file

```ts
 1  import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
 2  import { loadCart, saveCart } from '@/features/shop/cart/cart'
 3  import { cartSlice } from '@/features/shop/cart/cartSlice'
 4
 5  const listenerMiddleware = createListenerMiddleware()
 6
 7  export const store = configureStore({
 8    reducer: { cart: cartSlice.reducer },
 9    preloadedState: { cart: loadCart() },
10    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware),
11  })
12
13  export type RootState = ReturnType<typeof store.getState>
14  export type AppDispatch = typeof store.dispatch
15
16  // Save the cart after any action that changed it (a reducer returns a new object only when something changed).
17  listenerMiddleware.startListening.withTypes<RootState, AppDispatch>()({
18    predicate: (_action, currentState, previousState) => currentState.cart !== previousState.cart,
19    effect: (_action, listenerApi) => saveCart(listenerApi.getState().cart),
20  })
```

Four parts: **imports** (1–3), **building the store** (5–11), **two types** (13–14), **the auto-save** (16–20).

## 2. What the store is

The store is **one object** for the whole app. It does three jobs:

| Job | Method | Who uses it |
|---|---|---|
| Hold the current state | `store.getState()` → `{ cart: { items: [...] } }` | selectors, through `useAppSelector` |
| Accept actions | `store.dispatch(action)` | components, through `useAppDispatch` |
| Tell listeners "the state changed" | `store.subscribe(fn)` | React Redux, so components re-render |

You almost never call these three yourself. The hooks in lesson 5 do it for you.

There is **one** store in the app. Every slice lives inside it.

## 3. Lines 1–3: imports

```ts
import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import { loadCart, saveCart } from '@/features/shop/cart/cart'
import { cartSlice } from '@/features/shop/cart/cartSlice'
```

- `configureStore`: builds the store with good defaults.
- `createListenerMiddleware`: builds the tool for side effects like saving (section 7).
- `loadCart`, `saveCart`: the two helpers from `cart.ts` (lesson 2).
- `cartSlice`: the slice from lesson 3. The store needs its `reducer`.

This file sits in `src/store/`, a **shared place** (CLAUDE.md), so it may import from the cart module. It's the one
spot where all slices are brought together.

## 4. Lines 7–11: `configureStore`

### Line 8: `reducer`, which slice lives where

```ts
reducer: { cart: cartSlice.reducer },
```

"Put the cart slice under the key `cart`." The store's state becomes `{ cart: … }`. The key **must** be `cart`, because
the slice's `name` is `'cart'` and its selectors look at `state.cart` (lesson 3, section 5).

A second slice later would be one more line, for example `prefs: prefsSlice.reducer`. Redux Toolkit combines them into
one root reducer: each action goes to every slice, and each slice reacts only to its own action types.

### Line 9: `preloadedState`, starting from the saved cart

```ts
preloadedState: { cart: loadCart() },
```

"Don't start from the slice's empty `initialState`; start from **this**." `loadCart()` reads `localStorage`, so the
cart from your last visit is there on the first screen. It **replaces** `initialState` (checked in this project:
preloading `{ items: [9] }` makes `getState()` return `{ cart: { items: [9] } }` right away).

**When does this line run?** When `store.ts` is first imported, which happens while `main.tsx` loads, **before React
starts**. That's why a missing `loadCart` gave a blank page and the Error Boundary couldn't help: this code runs before
any component exists.

### Line 10: `middleware`

```ts
middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware),
```

Sections 5 and 6 explain this line.

## 5. What middleware is

**Middleware** is code that sees **every action on its way to the reducer**. In the bank picture: the people at the
door who check each form before it reaches the clerk.

```
dispatch(action)
    │
    ▼
┌─ middleware 1 ─┐ → ┌─ middleware 2 ─┐ → … → reducer → new state
└────────────────┘   └────────────────┘
```

Each one can look at the action, do something extra, or stop it. The **reducer** must stay pure, so anything with a
side effect (saving, logging, calling an API) is done in **middleware** instead.

### What `getDefaultMiddleware()` gives you

Redux Toolkit's sensible defaults (from its source, `buildGetDefaultMiddleware`):

| Middleware | When | What it does |
|---|---|---|
| **thunk** | always | lets you dispatch a **function** for async work. Not used in this project (server data uses TanStack Query) |
| **immutable check** | development only | throws if you change the state outside a reducer |
| **serializable check** | development only | warns if you put things in the state or actions that can't be turned into JSON (functions, class instances) |
| **action creator check** | development only | warns if you dispatch `addToCart` itself instead of `addToCart(product)` (forgot the `()`) |

That's 4 in development and 1 in production; the checks cost time, so the production build skips them. Passing a
function `(getDefaultMiddleware) => …` keeps all of these **and** lets you add your own.

## 6. `.prepend(…)`: adding our listener first

```ts
getDefaultMiddleware().prepend(listenerMiddleware.middleware)
```

`prepend` puts our middleware at the **front** of the list (`concat` would put it at the end). Redux Toolkit's docs
recommend `prepend` for the listener middleware: it handles a few special actions that can carry functions, and those
should reach it before the serializable check complains about them.

## 7. Lines 16–20: the auto-save (listener middleware)

```ts
const listenerMiddleware = createListenerMiddleware()                          // line 5
…
// Save the cart after any action that changed it (a reducer returns a new object only when something changed).
listenerMiddleware.startListening.withTypes<RootState, AppDispatch>()({
  predicate: (_action, currentState, previousState) => currentState.cart !== previousState.cart,
  effect: (_action, listenerApi) => saveCart(listenerApi.getState().cart),
})
```

The **listener middleware** runs your code **after** the reducer has done its work. You give it two functions:

| Part | Question it answers | Ours |
|---|---|---|
| **`predicate`** | "Should I run for this action?" Gets the action, the state **after**, and the state **before** | "Is the cart a different object than before?" |
| **`effect`** | "What should I do?" | save the cart to `localStorage` |

### Why `currentState.cart !== previousState.cart` works

From lesson 3, section 7: Immer returns **the same object** when a reducer changes nothing, and a **new** object when
it changes something. So `!==` is an exact "did the cart change?" test:

| Action | Cart changed? | `!==` | Saved? |
|---|---|---|---|
| `addToCart(mug)`, mug not in the cart yet | yes | `true` | yes |
| `addToCart(mug)`, mug already at its stock limit | no | `false` | no |
| `setQuantity` to the same number | no | `false` | no |
| `clearCart()` | yes | `true` | yes |

Checked in this project: the predicate saw `changed=true` for a real change, the effect saw the **new** items, and an
action that changed nothing gave `changed=false` (no save).

Comparing the **object** this way is very cheap: no looping through items to compare them.

### Small details

- **`_action`**: we don't need the action. The `_` at the start tells readers and the linter "unused on purpose". We
  react to **any** action that changed the cart, so future cart actions are saved automatically, with no list to keep
  up to date.
- **`listenerApi.getState()`**: the full store state, now including the change. `.cart` is our slice.
- **`.withTypes<RootState, AppDispatch>()`**: tells TypeScript the shape of our state, so `currentState.cart` is
  typed and a typo like `currentState.crat` is an error. (Same idea as the typed hooks in lesson 5.)
- **Why it's written after `configureStore`**: it needs the `RootState` type, which only exists once the store does.
  Listeners can be added at any time, so the order is fine.

### Why save here, and not somewhere else?

| Option | Problem |
|---|---|
| In the **reducer** | a side effect; reducers must be pure (lesson 3) |
| In each **component** after dispatching | every component must remember it; one forgotten place = a cart that isn't saved |
| `store.subscribe(…)` | works, but runs after **every** action and has no "before / after" to compare |
| **Listener middleware** | one place, runs only when the cart changed. CLAUDE.md: side effects go in the listener middleware |

## 8. Lines 13–14: the two types

```ts
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
```

- **`RootState`**: the type of the whole state. `typeof store.getState` is the type of that function, and
  `ReturnType<…>` is "whatever it returns", here `{ cart: CartState }`. It's **worked out from the store**, so adding a
  slice updates it by itself; you never write it by hand.
- **`AppDispatch`**: the exact type of this store's `dispatch`, including what the middleware allows (like thunks).

Both are used by the listener (line 17) and by the typed hooks in `hooks.ts` (lesson 5).

## 9. `main.tsx`: connecting the store to React

```tsx
import { Provider } from 'react-redux'
import { store } from './store/store.ts'
…
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ThemeProvider>
            <App />
          …
```

- **`<Provider store={store}>`** makes the store available to **every component inside it**.
- It's the **outermost** provider, so even the router, the theme and every page can use the cart.

### Provider is Context (lesson LEARN-12)

React Redux's `Provider` uses **React Context** under the hood, the same "radio station" as the theme. But it
broadcasts the **store object** (which never changes), not the cart itself. Components then **subscribe** to the store,
and each one re-renders only when **its own selected value** changes (lesson 5). That's the difference from our theme
Context, where every listener re-renders on every change.

## 10. The full journey of one click, now with real code

```
AddToCartButton:  dispatch(addToCart(product))
                          │  { type: 'cart/addToCart', payload: product }
                          ▼
store.dispatch ─► listener middleware (prepended, first in line)
              ─► dev checks (immutable, serializable, action creator) and thunk
              ─► root reducer ─► cartSlice.reducer ─► addToCart(state, action)    (Immer → new cart object)
                          │
                          ▼
listener predicate: currentState.cart !== previousState.cart  → true
listener effect:    saveCart(listenerApi.getState().cart)       → localStorage
                          │
                          ▼
store notifies subscribers ─► components re-check their selectors ─► re-render where needed (lesson 5)
```

## 11. Limits

- **One store, loaded once.** `loadCart()` runs once, at startup. A cart changed in **another tab** isn't picked up
  until you reload this one. (Listening to the browser's `storage` event would fix that; not needed here.)
- **Saves on every change.** Clicking **+** five times saves five times. `localStorage` is fast enough for a small
  cart; a big, busy state might wait a moment and save once ("debounce").
- **The dev checks only run in development.** A bug they would catch is silent in the production build, so keep them
  on (the default) while developing.

## 12. Quick check

1. Why must the key in `reducer: { cart: … }` be `cart`?
2. What does `preloadedState` do, and when does that line run?
3. What is middleware, in one sentence?
4. Why does `currentState.cart !== previousState.cart` tell us the cart changed?
5. What does `<Provider>` broadcast: the cart, or the store?

<details>
<summary>Answers</summary>

1. The slice's `name` is `'cart'`, and its selectors read `state.cart`. A different key and they'd find nothing.
2. It starts the store from the saved cart (`loadCart()`) instead of the empty `initialState`. It runs when `store.ts`
   is first imported, before React starts.
3. Code that sees every action on its way to the reducer, the place for side effects and checks.
4. Immer returns the same object when nothing changed and a new object when something did.
5. The **store**. Components subscribe to it and re-render only when their own selected value changes.

</details>

---

Next: **Lesson 5: components** (`hooks.ts`, `AddToCartButton.tsx`, `CartView.tsx`, `ShopLayout.tsx`): reading,
dispatching, and when components re-render.
