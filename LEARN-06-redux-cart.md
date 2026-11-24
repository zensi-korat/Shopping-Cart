# LEARN 06: the cart with Redux Toolkit (step 7)

Files: `features/shop/cart/cart.ts`, `features/shop/cart/cartSlice.ts`, `src/store/store.ts`, `src/store/hooks.ts`,
`features/shop/cart/components/AddToCartButton.tsx`, `features/shop/cart/components/CartView.tsx`,
`src/layouts/ShopLayout.tsx` (badge), `src/main.tsx` (`Provider`), `features/shop/cart/__tests__/cartSlice.test.ts`.

## 1. Why Redux for the cart (and not for products)?

| Data | Kind | Tool |
|---|---|---|
| products, one product | **server state**: lives on the server, we hold a copy that can go stale | TanStack Query |
| the cart | **client state**: exists only in this browser until checkout | **Redux** |

The cart is read and changed by components that are far apart: the header badge, the product page button, the
cart page (and checkout in step 9). Passing it down through props would go through every component in between
("prop drilling"). A **global store** lets any component read or change it directly.

Redux is one way to do that; Zustand (used in Pool) and Context (step 10) are others. Redux is the most widely
used in larger React codebases, which is why it's worth learning.

## 2. The Redux idea in one picture

```
   component                    store                          component
  ───────────                ───────────                      ───────────
  dispatch(action)  ──────►  reducer(state, action)  ──────►  useSelector(selector)
  "addToCart(mug)"           → returns a NEW state             re-renders if ITS value changed
```

- **State**: one plain object for the whole app: `{ cart: { items: [...] } }`.
- **Action**: a plain object describing **what happened**: `{ type: 'cart/addToCart', payload: { id: 1, … } }`.
- **Reducer**: a **pure function** `(state, action) => newState`. The only place state changes.
- **Dispatch**: sending an action to the store.
- **Selector**: a function that reads a piece of state: `(state) => state.cart.items`.

The state never changes "by itself": every change is an action you can see, log and replay (Redux DevTools).

## 3. `createSlice` (`features/shop/cart/cartSlice.ts`)

A **slice** = one part of the state (`cart`) with its reducers and selectors, in one call:

```ts
export const cartSlice = createSlice({
  name: 'cart',                 // action types become 'cart/addToCart', 'cart/clearCart', …
  initialState,                 // { items: [] }
  reducers: {
    addToCart(state, action: PayloadAction<Omit<CartItem, 'quantity'>>) { … },
    setQuantity(state, action: PayloadAction<{ id: number; quantity: number }>) { … },
    removeFromCart(state, action: PayloadAction<number>) { … },
    clearCart(state) { state.items = [] },
  },
  selectors: {
    selectCartItems: (state) => state.items,
    selectCartCount: (state) => state.items.reduce((count, item) => count + item.quantity, 0),
    selectCartTotal: (state) => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
  },
})

export const { addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions
export const { selectCartItems, selectCartCount, selectCartTotal } = cartSlice.selectors
```

- For every reducer, RTK generates an **action creator** with the same name:
  `addToCart(mug)` → `{ type: 'cart/addToCart', payload: mug }`. You never write action types by hand.
- **`PayloadAction<T>`** types the `payload`. `Omit<CartItem, 'quantity'>` = "a cart item without quantity", so
  the button can pass a whole `Product` (it has those fields and more).
- **`selectors`** inside the slice receive **the slice's state** (`state.items`), but the exported ones take the
  **root state** (`{ cart: … }`): RTK adds the `.cart` step for you. That's why the tests call
  `selectCartCount({ cart })`.

## 4. Immer: "mutating" code that doesn't mutate

```ts
addToCart(state, action) {
  const item = state.items.find((cartItem) => cartItem.id === id)
  if (item) item.quantity = Math.min(item.quantity + 1, item.stock)   // looks like a mutation…
  else if (stock > 0) state.items.push({ … quantity: 1 })              // …and so does this
}
```

The Redux rule: **never change the old state; return a new one.** That's how Redux (and React) detect a change
cheaply: "is it the same object? then nothing changed."

Writing new objects by hand is noisy (`{ ...state, items: state.items.map(…) }`). RTK uses **Immer**: `state` in
a reducer is a **draft**. Immer records what you "change" on it and builds a **new** state from that, leaving the
old one untouched. The test `does not change the old state` proves it.

Only inside `createSlice` reducers! Anywhere else, `push` really mutates.

## 5. Business rules live in the reducer

- **Quantity never above stock**: `Math.min(item.quantity + 1, item.stock)`.
- **Quantity never below 1**: `Math.min(Math.max(quantity, 1), item.stock)` ("clamp"). Removing is a separate,
  explicit action.
- **Out of stock can't be added**: `else if (stock > 0)`.
- **Only the needed fields are stored**: the payload is destructured (`const { id, title, price, thumbnail, stock }`),
  so a product's `description`, `rating`… never reach the cart (or `localStorage`).

The buttons are **also** disabled at the limits, but the reducer is the real guard: whatever dispatches, the rule
holds. And because reducers are pure, these rules are easy to test (§10).

## 6. The store (`src/store/store.ts`)

```ts
export const store = configureStore({
  reducer: { cart: cartSlice.reducer },
  preloadedState: { cart: loadCart() },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware),
})

export type RootState = ReturnType<typeof store.getState>     // { cart: CartState }
export type AppDispatch = typeof store.dispatch
```

- **`reducer: { cart: … }`**: each slice gets a key in the root state. More slices later = more keys.
- **`preloadedState`**: the starting state. Here, the cart saved in `localStorage` last time.
- **`configureStore`** also turns on, in development: the **Redux DevTools** connection, and checks that warn if
  you mutate state outside a reducer or put non-serializable values (functions, class instances) in it.
- **`RootState` / `AppDispatch`** are **derived** from the store, never written by hand.

`<Provider store={store}>` in `main.tsx` makes the store available to every component (like
`QueryClientProvider` for the query cache).

## 7. Typed hooks (`src/store/hooks.ts`)

```ts
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
```

The plain `useSelector` doesn't know our state's shape (`state` would be `unknown`). These versions do, so
`useAppSelector((state) => state.cart.items)` is fully typed and autocompleted. Always use these two.

## 8. Reading and writing from components

```tsx
const dispatch = useAppDispatch()
const count = useAppSelector(selectCartCount)               // read
dispatch(addToCart(product))                                // write
```

- **`useAppSelector` subscribes**: after every action, it runs the selector again and re-renders the component
  **only if the result changed** (compared with `===`). The header badge re-renders when the count changes,
  not when anything else in the store does.
- That's why selectors should return either **primitives** (numbers, strings) or **existing** objects from the
  state (`state.items`). A selector that builds a **new** array each time (`state.items.map(…)`) is "changed" on
  every action → needless re-renders. (When you need a derived array, RTK's `createSelector` memoizes it.)
- An **inline selector** is fine for one-off reads:
  ```ts
  const inCart = useAppSelector((state) => selectCartItems(state).find((item) => item.id === product.id)?.quantity ?? 0)
  ```
  It returns a number, so the button re-renders only when **this** product's quantity changes.
- **Derived values are selectors, not state**: the count and total are computed from `items`; storing them too
  would mean keeping three things in sync.

## 9. Middleware and the listener (saving the cart)

**Middleware** sits between `dispatch` and the reducer: every action passes through it. It's the place for
**side effects** (things that aren't "compute the new state": saving, logging, calling an API), which must never
happen inside a reducer (reducers stay pure).

RTK's **listener middleware** lets you say "when X happens, do Y":

```ts
listenerMiddleware.startListening.withTypes<RootState, AppDispatch>()({
  predicate: (_action, currentState, previousState) => currentState.cart !== previousState.cart,
  effect: (_action, listenerApi) => saveCart(listenerApi.getState().cart),
})
```

- **`predicate`** decides **when**: here "the cart object is a different object than before". Because reducers
  return a new object **only** when something changed, this one check covers every cart action (add, +, −, remove,
  clear), including ones we add later. No list of actions to keep up to date.
- **`effect`** is **what** to do: write the cart to `localStorage`.
- It's added **after** `configureStore`, so `RootState` (which comes from the store) can type it. Listeners can be
  added at any time.
- **`.prepend(…)`**: put our middleware **before** RTK's default ones.

Why not save inside the component's click handler? Then every place that changes the cart would have to
remember to save. With the listener, components only dispatch; saving happens in one place.

## 10. `localStorage` and why it gets Zod (`features/shop/cart/cart.ts`)

- `localStorage` stores **strings** only, per site, and survives refresh and restart.
  `setItem(key, JSON.stringify(value))` / `JSON.parse(getItem(key))`.
- What's in it may be **anything**: an old cart shape from an earlier version of the app, data edited by hand in
  DevTools, or broken JSON. So `loadCart` checks it with Zod like an API response, and **any** problem → empty cart
  (`try / catch`), instead of crashing the app at startup.
- `saveCart` also has a `try / catch`: storage can be **full** or **blocked** (some private modes). The cart still
  works; it just won't survive a refresh.

## 11. Testing a slice

```ts
const state = reducer(reducer(empty, addToCart(mug)), addToCart(mug))
expect(state.items[0].quantity).toBe(2)
```

A reducer is a pure function, so a test is just: start state + action → check the result. No browser, no React,
no store. The 9 tests cover adding, the stock limit, out of stock, clamping, removing, clearing, immutability and
the selectors. (`toEqual` compares contents; `toBe` checks it's the very same value/object.)

## 12. Small UI notes

- **Count badge**: `relative` on the button + `absolute -top-2 -right-2` on the Badge places it on the corner.
  `aria-label={`Cart, ${cartCount} items`}` so screen readers hear the count too.
- **Icon-only buttons** (−, +, trash) have an `aria-label`: there's no text for screen readers otherwise.
- **`tabular-nums`**: all digits the same width, so prices and quantities don't jiggle when they change.
- **`divide-y`**: a border **between** the rows (not above the first one).
- **`lg:grid-cols-[1fr_20rem]`**: on large screens, the rows take the remaining width and the summary is 20rem.
- **`hidden sm:block`** on the line total: on phones the row is too narrow, so it's hidden there.
- The product page **uses** the cart, but the two modules don't import each other: `ProductPage` passes
  `AddToCartButton` into `ProductDetails` (its `actions` prop). See LEARN 10.

## 13. Redux DevTools

Install the **Redux DevTools** browser extension. Then open DevTools → Redux tab: every action
(`cart/addToCart`…) with its payload, the state before and after, and a "diff" of what changed. You can even
jump back to an earlier state ("time travel").

## 14. Limits to know about

- **Prices in the cart are a snapshot.** If the admin changes a price later (step 8), the cart still shows the
  old one. That's why checkout (step 9) sends only **ids and quantities** and the **server** works out the
  prices: the browser can never be trusted to say what something costs (anyone can edit `localStorage`).
- **Stock is a snapshot too**: the server must check stock again at checkout.
- **Two open tabs** don't sync: each has its own store and the last one to save wins. (The browser's `storage`
  event could sync them.)
