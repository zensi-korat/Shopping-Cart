# LEARN 15 · Redux lesson 3: the slice (`cartSlice.ts`)

> **Update (LEARN-17):** `setQuantity` was replaced by the `changeQuantity` thunk, which asks the server for the
> fresh stock first. The ideas below are unchanged; see [LEARN-17](LEARN-17-cart-thunk.md) for the new code.

File: `src/features/shop/cart/cartSlice.ts` (39 lines). Previous: [lesson 2, the cart's data](LEARN-15-redux-2-cart-data.md).

This file is the **heart** of the cart. It holds every rule about how the cart may change (the **reducers**), the
**actions** components send, and the **selectors** components use to read. In the bank picture from lesson 1, this is
the clerk's rulebook.

---

## 1. The whole file

```ts
 1  import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
 2  import type { CartItem, CartState } from './cart'
 3
 4  const initialState: CartState = { items: [] }
 5
 6  export const cartSlice = createSlice({
 7    name: 'cart',
 8    initialState,
 9    reducers: {
10      // Takes a whole product; only the fields the cart needs are kept.
11      addToCart(state, action: PayloadAction<Omit<CartItem, 'quantity'>>) {
12        const { id, title, price, thumbnail, stock } = action.payload
13        const item = state.items.find((cartItem) => cartItem.id === id)
14        if (item) {
15          item.quantity = Math.min(item.quantity + 1, item.stock)
16        } else if (stock > 0) {
17          state.items.push({ id, title, price, thumbnail, stock, quantity: 1 })
18        }
19      },
20      setQuantity(state, action: PayloadAction<{ id: number; quantity: number }>) {
21        const item = state.items.find((cartItem) => cartItem.id === action.payload.id)
22        if (item) item.quantity = Math.min(Math.max(action.payload.quantity, 1), item.stock)
23      },
24      removeFromCart(state, action: PayloadAction<number>) {
25        state.items = state.items.filter((item) => item.id !== action.payload)
26      },
27      clearCart(state) {
28        state.items = []
29      },
30    },
31    selectors: {
32      selectCartItems: (state) => state.items,
33      selectCartCount: (state) => state.items.reduce((count, item) => count + item.quantity, 0),
34      selectCartTotal: (state) => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
35    },
36  })
37
38  export const { addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions
39  export const { selectCartItems, selectCartCount, selectCartTotal } = cartSlice.selectors
```

Four parts: **setup** (lines 1–8), **reducers** (9–30), **selectors** (31–35), **exports** (38–39).

## 2. What is a "slice"?

The store holds **all** shared state in one object. Each feature owns one **slice** of it:

```ts
// the whole store state (RootState)
{
  cart: { items: [...] },   ← the cart slice, owned by cartSlice.ts
  // a future feature (say, user preferences) would add its own slice here
}
```

A slice file keeps **everything about one piece of state together**: its starting value, the ways it can change, and
the ways to read it. The shop has one slice so far.

## 3. Lines 1–2: imports

```ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { CartItem, CartState } from './cart'
```

- **`createSlice`**: the Redux Toolkit function that builds a slice from one config object (line 6).
- **`type PayloadAction`**: a TypeScript type for "an action whose payload has this shape". `type` in the import
  means it's only a type; nothing of it ends up in the JavaScript the browser runs.
- **`CartItem`, `CartState`**: the shapes from `cart.ts` (lesson 2). The slice doesn't redefine them; it reuses them.

## 4. Line 4: the starting state

```ts
const initialState: CartState = { items: [] }
```

An empty cart. `: CartState` makes TypeScript check it has the right shape.

When is it actually used? The real store starts from `loadCart()` instead (`preloadedState` in `store.ts`, lesson 4),
which **overrides** it. So `initialState` is the fallback: the slice's own "nothing yet" value, and what Redux would use
if no saved cart were given.

## 5. Lines 6–8: `createSlice` and `name`

```ts
export const cartSlice = createSlice({
  name: 'cart',
  initialState,
  …
})
```

**`name: 'cart'`** is used twice by Redux Toolkit:

1. **As the start of every action type.** The reducer `addToCart` gets the type **`'cart/addToCart'`**. That's the
   text you see in Redux DevTools, and how Redux tells actions apart.
2. **As the slice's place in the store** (its "reducer path"). The selectors (section 11) look for the cart at
   `state.cart`, so the store must register this reducer under the key `cart`, which it does:
   `reducer: { cart: cartSlice.reducer }`.

`initialState,` is short for `initialState: initialState` (when the property name and the variable name are the same).

## 6. Reducers: the rules for changing the state

A **reducer** is a function: **(current state, action) → next state**.

```ts
reducers: {
  addToCart(state, action) { … },
  setQuantity(state, action) { … },
  removeFromCart(state, action) { … },
  clearCart(state) { … },
}
```

Each name becomes **one kind of change** the cart supports. Every reducer gets:

- **`state`**: this slice's current state (`{ items: [...] }`), **not** the whole store.
- **`action`**: the action that was dispatched. The useful part is **`action.payload`**: the data that came with it
  (which product, which quantity…).

### The golden rule: reducers must be pure

A **pure function** gives the same output for the same input and touches nothing outside itself. So a reducer must
**not**:

- call an API, read or write `localStorage`, or start a timer (side effects; those go in the listener, lesson 4),
- use `Math.random()` or `Date.now()` (a different result each time),
- change anything other than its `state` draft (next section).

Why so strict? Then the same actions in the same order **always** give the same cart. That makes bugs reproducible,
tests easy (section 13), and DevTools able to replay history.

## 7. Immer: code that looks like it changes state, but doesn't

Look at line 15:

```ts
item.quantity = Math.min(item.quantity + 1, item.stock)
```

That looks like it **changes** the existing item. In Redux you must **never** change the old state. Instead you create
a new state, because React Redux finds out "something changed" by comparing **old object !== new object**. If you
changed the old object in place, it would still be the **same** object, and nothing would re-render.

So why is line 15 allowed? Because Redux Toolkit runs every reducer through a library called **Immer**:

```
real state (frozen, never touched)
      │
      ▼
Immer gives the reducer a DRAFT: a stand-in copy that records every change
      │
reducer "changes" the draft:  item.quantity = 2
      │
      ▼
Immer builds a brand-NEW state from those recorded changes
(parts that didn't change are reused, so it's cheap)
```

You write simple "change it" code; Immer turns it into a correct new state. Without Immer, line 15 would look like:

```ts
return {
  ...state,
  items: state.items.map((cartItem) =>
    cartItem.id === id ? { ...cartItem, quantity: Math.min(cartItem.quantity + 1, cartItem.stock) } : cartItem,
  ),
}
```

Same result, much harder to read. That's the main reason Redux Toolkit exists.

Two facts checked in this project:

- **No change → the same object.** If a reducer changes nothing (for example, adding a product that's already at its
  stock limit), Immer returns **the very same state object**. That matters twice: components don't re-render, and the
  save listener (lesson 4) doesn't save, because it compares `currentState.cart !== previousState.cart`.
- **The real state is frozen.** Redux Toolkit freezes it (`Object.isFrozen` is `true`). If some component tried
  `items[0].quantity = 5` outside a reducer, JavaScript would throw an error instead of silently breaking things.

### Immer's two ways (pick one per reducer)

| Way | Example | Used in |
|---|---|---|
| **Change the draft** and return nothing | `item.quantity = 2` / `state.items.push(…)` / `state.items = []` | all four reducers |
| **Return a whole new state** | `return { items: [] }` | not used here |

Never both in one reducer. And never `state = { items: [] }`: that only points the local `state` variable somewhere
else, and Immer never sees it. `state.items = []` (changing a **property** of the draft) does work.

## 8. `addToCart` (lines 10–19), line by line

```ts
// Takes a whole product; only the fields the cart needs are kept.
addToCart(state, action: PayloadAction<Omit<CartItem, 'quantity'>>) {
```

- **`PayloadAction<Omit<CartItem, 'quantity'>>`**: the payload is a cart item **without** `quantity`:
  `{ id, title, price, thumbnail, stock }`. The **caller** doesn't decide the quantity; the reducer does.
  `Omit<Type, 'key'>` means "this type, minus that key".
- The comment explains a choice: components pass a **whole product** (it also has `description`, `category`,
  `rating`…). TypeScript allows extra fields there.

```ts
const { id, title, price, thumbnail, stock } = action.payload
```

**Destructuring**: take these five fields out of the payload into variables. This is where the extra fields
(`description`, …) are **dropped**: only these five are used below, so only these five end up in the cart.
`cartSlice.test.ts` checks it ("keeps only the cart fields of a full product").

```ts
const item = state.items.find((cartItem) => cartItem.id === id)
```

Is this product already in the cart? `find` returns the first matching item, or `undefined`.

```ts
if (item) {
  item.quantity = Math.min(item.quantity + 1, item.stock)
}
```

**Already in the cart → one more**, but never above the stock. `Math.min(a, b)` returns the smaller number:

| quantity | stock | `Math.min(quantity + 1, stock)` |
|---|---|---|
| 1 | 3 | `min(2, 3)` = **2** |
| 3 | 3 | `min(4, 3)` = **3** (no change → same object, section 7) |

```ts
else if (stock > 0) {
  state.items.push({ id, title, price, thumbnail, stock, quantity: 1 })
}
```

**Not in the cart yet → add it with quantity 1**, but only if there's any stock. Out of stock (`stock` is `0`) → do
nothing. `push` on the draft is fine; Immer turns it into a new array.

## 9. `setQuantity` (lines 20–23)

```ts
setQuantity(state, action: PayloadAction<{ id: number; quantity: number }>) {
  const item = state.items.find((cartItem) => cartItem.id === action.payload.id)
  if (item) item.quantity = Math.min(Math.max(action.payload.quantity, 1), item.stock)
},
```

Used by the **−** and **+** buttons on the cart page. The payload says which item and the wanted quantity:
`{ id: 1, quantity: 4 }`.

`Math.min(Math.max(wanted, 1), stock)` **clamps** the number between 1 and the stock. Read it from the inside out:

| wanted | `Math.max(wanted, 1)` (at least 1) | `Math.min(…, stock)` with stock 3 (at most 3) |
|---|---|---|
| 2 | 2 | **2** |
| 0 | 1 | **1** |
| 99 | 99 | **3** |

So a quantity can never be 0, negative, or above the stock, whatever a component sends. Removing an item is a
separate, deliberate action (next section). This is a **business rule in the reducer**: wherever the action comes
from, the rule holds.

`if (item)` without `{ }`: fine for one short line. Unknown id → nothing happens.

## 10. `removeFromCart` and `clearCart` (lines 24–29)

```ts
removeFromCart(state, action: PayloadAction<number>) {
  state.items = state.items.filter((item) => item.id !== action.payload)
},
clearCart(state) {
  state.items = []
},
```

- **`removeFromCart`**: the payload is just the product **id** (a `number`). `filter` keeps every item whose id is
  **not** that one, and returns a new array that we assign to the draft.
- **`clearCart`**: needs no data, so there's no `action` parameter. The action creator is called with no argument:
  `dispatch(clearCart())`.

## 11. Selectors (lines 31–35): reading the state

```ts
selectors: {
  selectCartItems: (state) => state.items,
  selectCartCount: (state) => state.items.reduce((count, item) => count + item.quantity, 0),
  selectCartTotal: (state) => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
},
```

A **selector** is a function: **state → one value**. Components use them to read (lesson 5).

- **`selectCartItems`**: the items array as it is.
- **`selectCartCount`**: how many **pieces** in total (2 mugs + 1 pen = 3), for the header badge.
- **`selectCartTotal`**: the price of everything (2 × $10 + 1 × $2.50 = $22.50), for the order summary.

### `reduce`, slowly

`reduce` walks through an array and builds **one** value. `(count, item) => count + item.quantity` runs once per item;
`0` is where it starts:

```
start:            count = 0
item mug, qty 2:  count = 0 + 2 = 2
item pen, qty 1:  count = 2 + 1 = 3     → result 3
```

### Derived values are calculated, never stored

The count and total are **not** saved in the state; they're worked out from `items` whenever someone asks. If
`count` were stored too, every reducer would have to remember to update it, and one forgotten line would make the badge
wrong. **Store the minimum, calculate the rest.** (CLAUDE.md: "derived values as selectors".)

### Slice state in, root state out

Inside `selectors: { … }`, `state` is **the cart slice** (`{ items }`). But components hold the **whole** store
state (`{ cart: { items } }`). `cartSlice.selectors` wraps each selector so it takes the **whole** state and looks
inside `state.cart` itself (thanks to `name: 'cart'`, section 5). That's why the test calls
`selectCartCount({ cart })`, and why components can pass selectors straight to `useAppSelector`.

## 12. Lines 38–39: the exports

```ts
export const { addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions
export const { selectCartItems, selectCartCount, selectCartTotal } = cartSlice.selectors
```

`createSlice` **generated** one **action creator** per reducer. Destructuring pulls them out so other files can
`import { addToCart } from '../cartSlice'`.

What an action creator does:

```ts
addToCart(mug)
// → { type: 'cart/addToCart', payload: { id: 1, title: 'Mug', price: 10, thumbnail: '…', stock: 3 } }

clearCart()
// → { type: 'cart/clearCart', payload: undefined }
```

It only **builds** the object. Nothing changes until that object is **dispatched** (lesson 5).

And `cartSlice.reducer` (used by `store.ts`) is **one** function that combines all four: it looks at `action.type`
and runs the matching reducer.

### What `createSlice` saved you from writing

Old-style, hand-written Redux for just two of the four actions:

```ts
const ADD_TO_CART = 'cart/addToCart'
const CLEAR_CART = 'cart/clearCart'
const addToCart = (product) => ({ type: ADD_TO_CART, payload: product })
const clearCart = () => ({ type: CLEAR_CART })

function cartReducer(state = initialState, action) {
  switch (action.type) {
    case ADD_TO_CART:  return { ...state, items: /* copy and update by hand */ }
    case CLEAR_CART:   return { ...state, items: [] }
    default:           return state
  }
}
```

`createSlice` writes the type strings, the action creators and the `switch` for you, and adds Immer.

## 13. How the test file uses all this

`src/features/shop/cart/__tests__/cartSlice.test.ts` calls the reducer **directly**, with no store, no React and no
browser:

```ts
const reducer = cartSlice.reducer
const state = reducer(empty, addToCart(mug))     // old state + action → new state
expect(state.items).toEqual([{ ...mug, quantity: 1 }])
```

That's possible only because reducers are **pure** (section 6). Lesson 6 goes through the tests one by one.

## 14. Limits

- **The stock is a snapshot.** Line 15 uses `item.stock`, saved when the product was first added. If the shop's stock
  changes later, the cart keeps the old limit until the item is removed and added again. (Lesson 2, section 9: the
  server must check stock at checkout.)
- **No "remove at 0".** `setQuantity` never goes below 1; removing is only through `removeFromCart`. That's a deliberate
  choice: the **−** button can't remove something by accident.

## 15. Quick check

1. What two things does `name: 'cart'` control?
2. Why is `item.quantity = …` allowed inside a reducer, but not inside a component?
3. With stock 5, what does `setQuantity({ id, quantity: 8 })` set? And `quantity: -1`?
4. Why isn't the item count stored in the state?
5. What does `addToCart(mug)` do on its own, without `dispatch`?

<details>
<summary>Answers</summary>

1. The start of every action type (`'cart/addToCart'`) and where the selectors look in the store (`state.cart`).
2. Inside a reducer, Immer gives you a draft and builds a new state from it. Outside, the state is frozen and must
   never be changed: React Redux would miss the change, and Redux Toolkit makes it throw an error.
3. `5` (at most the stock), and `1` (at least 1).
4. It can be calculated from `items` (a derived value, `selectCartCount`). Storing it would mean keeping two things in
   sync, and they could disagree.
5. Nothing changes. It only builds the action object `{ type: 'cart/addToCart', payload: mug }`; `dispatch` sends it.

</details>

---

Next: **Lesson 4: the store** (`store.ts` and `main.tsx`): how the store is built, middleware, and the auto-save.
