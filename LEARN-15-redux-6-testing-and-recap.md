# LEARN 15 · Redux lesson 6: testing, DevTools, and the big recap

> **Update (LEARN-17):** `setQuantity` was replaced by the `changeQuantity` thunk, which asks the server for the
> fresh stock first. The ideas below are unchanged; see [LEARN-17](LEARN-17-cart-thunk.md) for the new code.

Files: `src/features/shop/cart/__tests__/cartSlice.test.ts` (71 lines, 9 tests). Previous:
[lesson 5, components](LEARN-15-redux-5-components.md).

This is the **last** Redux lesson. Three parts:

1. **Testing** the cart rules, without a browser.
2. **Redux DevTools**: watching the store live.
3. **When not to use Redux**, and a recap of everything.

---

## Part 1: testing the slice

### Why reducers are the easiest code to test

A reducer is a **pure function** (lesson 3): same input → same output, no errands. So a test is just:

```
give it a state + an action  →  look at the new state  →  is it what we expect?
```

No browser, no React, no store, no server. Each test takes a fraction of a millisecond.

### Run them yourself

```bash
npx vitest run src/features/shop/cart
```

You should see `Tests  9 passed (9)`. (`npm test` and `npm run check` run them too, together with every other test.)

### The words a test uses (Vitest)

| Word | Plain meaning |
|---|---|
| `describe('cartSlice', …)` | a **folder** that groups tests with a name |
| `it('adds a new product…', …)` | **one test**. Read it as a sentence: "it adds a new product with quantity 1" |
| `expect(x).toBe(3)` | "x must be **exactly** 3" (uses `===`; for numbers, text, true/false) |
| `expect(x).toEqual([…])` | "x must **look the same** as this" (compares contents; for objects and arrays) |
| `expect(x).not.…` | the opposite: "x must **not** …" |
| `toHaveLength(1)` | "the list has 1 thing in it" |
| `toHaveProperty('description')` | "the object has a field called `description`" |

If any `expect` is wrong, that test fails and Vitest shows what it got vs. what it expected.

### Lines 1–16: the setup

```ts
 1  import { describe, expect, it } from 'vitest'
 2  import type { CartState } from '../cart'
 3  import {
 4    addToCart,
 …
11  } from '../cartSlice'
12
13  const reducer = cartSlice.reducer
14  const mug = { id: 1, title: 'Mug', price: 10, thumbnail: 'mug.png', stock: 3 }
15  const pen = { id: 2, title: 'Pen', price: 2.5, thumbnail: 'pen.png', stock: 10 }
16  const empty: CartState = { items: [] }
```

- **Line 13:** a short name for the reducer, because it's used in every test.
- **Lines 14–15:** two pretend products. The mug has only **3 in stock**, so we can test the stock limit.
- **Line 16:** an empty cart to start from.

(These are test **data**, not app constants, so they stay in the test file.)

### The 9 tests, one by one

**Test 1: adding a new product (lines 19–22)**

```ts
const state = reducer(empty, addToCart(mug))
expect(state.items).toEqual([{ ...mug, quantity: 1 }])
```

Empty cart + "add mug" → the cart has the mug with `quantity: 1`. `{ ...mug, quantity: 1 }` means "all the mug's
fields, plus `quantity: 1`".

This is the whole pattern: **`reducer(oldState, action)` → new state**. Exactly what the store does when you
`dispatch`, but called by hand.

**Test 2: only the cart's fields are kept (lines 24–27)**

```ts
const state = reducer(empty, addToCart({ ...mug, description: 'Not needed' } as typeof mug))
expect(state.items[0]).not.toHaveProperty('description')
```

The real product page sends a **whole** product, with many extra fields. This test sends a mug with an extra
`description`, and checks that the cart **didn't** keep it.

`as typeof mug` tells TypeScript "treat this like a normal mug". Without it, TypeScript shows an error ("`description`
does not exist in type…"), because it spots the extra field. Here the extra field is **on purpose**: that's what
we're testing.

**Test 3: adding the same product twice (lines 29–33)**

```ts
const state = reducer(reducer(empty, addToCart(mug)), addToCart(mug))
expect(state.items).toHaveLength(1)
expect(state.items[0].quantity).toBe(2)
```

Read the first line from the **inside out**: add the mug to the empty cart, then add the mug **again** to that result.
Expected: still **one** row, with quantity **2**. Not two separate mug rows.

**Test 4: never above the stock (lines 35–39)**

```ts
let state = empty
for (let i = 0; i < 5; i++) state = reducer(state, addToCart(mug))
expect(state.items[0].quantity).toBe(3)
```

Add the mug **5 times**. The mug has only 3 in stock, so the quantity must stop at **3**.

**Test 5: out of stock is never added (lines 41–44)**

`addToCart({ ...mug, stock: 0 })` → the cart stays empty (`[]`).

**Test 6: `setQuantity` stays between 1 and the stock (lines 46–50)**

```ts
expect(reducer(start, setQuantity({ id: 1, quantity: 99 })).items[0].quantity).toBe(3)
expect(reducer(start, setQuantity({ id: 1, quantity: 0 })).items[0].quantity).toBe(1)
```

Ask for 99 → you get 3 (the stock). Ask for 0 → you get 1. This is the **real safety** behind the greyed-out
**−** and **+** buttons (lesson 5).

**Test 7: remove and clear (lines 52–56)**

Start with a mug and a pen. Remove the mug (`id` 1) → only the pen (`id` 2) is left. Clear → empty.

`.map((item) => item.id)` turns the items into just their ids, `[2]`, so the check is short and easy to read.

**Test 8: the old state is never changed (lines 58–62)**

```ts
const next = reducer(empty, addToCart(mug))
expect(empty.items).toEqual([])
expect(next).not.toBe(empty)
```

After adding, `empty` must **still be empty**, and the result must be a **different object**. This checks Immer's
promise from lesson 3. It's also what the auto-save needs: the listener compares old and new with `!==`
(lesson 4).

**Test 9: count and total (lines 64–70)**

```ts
let cart = reducer(empty, addToCart(mug))
cart = reducer(cart, addToCart(mug))
cart = reducer(cart, addToCart(pen))
expect(selectCartCount({ cart })).toBe(3)
expect(selectCartTotal({ cart })).toBe(22.5)
```

2 mugs + 1 pen → count **3**, total 2 × 10 + 2.5 = **22.5**.

Why `{ cart }`? Selectors read from the **whole** store state and look inside `state.cart` (lesson 3). So we wrap
our cart the same way: `{ cart }` is short for `{ cart: cart }`.

### What these tests do NOT check

They check the **rules** (the slice). They don't check that a button really dispatches, or that the badge shows
the number. That needs a component test (React Testing Library), which is the next big step of the project (10e).

### Try breaking it

1. In `cartSlice.ts`, change `Math.min(item.quantity + 1, item.stock)` to `item.quantity + 1`.
2. Run `npx vitest run src/features/shop/cart`. Test 4 **fails**: `expected 5 to be 3`.
3. Put it back. All green again.

That's what tests are for: you break a rule by accident, and a test tells you right away.

---

## Part 2: Redux DevTools, watching the store live

### Set up

Install the **Redux DevTools** browser extension (Chrome / Edge / Firefox). That's all. `configureStore` connects to
it **by itself**: its `devTools` option is on by default (checked in Redux Toolkit's source: `devTools = true`).

### Use it

1. Open the shop, then the browser DevTools (F12) → the **Redux** tab.
2. Click **Add to cart** on a product.

On the **left** you see a list of every action, in order: `cart/addToCart`, `cart/setQuantity`… On the **right**,
pick a tab:

| Tab | Shows | Useful for |
|---|---|---|
| **Action** | the form that was sent: `type` and `payload` | "what did the button really send?" |
| **State** | the whole store after that action | "what's in the cart right now?" |
| **Diff** | **only what changed**, e.g. `items[0].quantity: 1 → 2` | "did my action change what I expected?" |

### Time travel

Click any older action in the list and press **Jump**. The app goes back to how it looked at that moment: the badge
and cart page show the old cart. Jump to the last action to come back. This works because every state is a separate,
frozen object (Immer, lesson 3); nothing was ever overwritten.

### Debugging tip

A button "does nothing"? Open the Redux tab and click it:
- **No action appears** → it's not dispatching (often the forgotten `dispatch`, lesson 5).
- **An action appears, but the Diff is empty** → the reducer decided not to change anything (for example, the stock
  limit).

### One limit

Because `devTools` is on by default, a **production** build connects too, so anyone with the extension can look at
the store. Fine for a cart. A real app with private data in Redux would set `devTools: false` for production.

---

## Part 3: what Redux is NOT for

Redux is good for one kind of data: **client state shared by many parts of the app**. Everything else has a better
home. This is the project's rule (CLAUDE.md, "State: where data lives"):

| Data | Example | Lives in | Why not Redux |
|---|---|---|---|
| Server data | products, orders | **TanStack Query** | Query already handles loading, errors, caching, refetching. Copying it into Redux would mean two copies that can disagree |
| Shared client state | **the cart** | **Redux** ✅ | many components read and change it; it's ours, not the server's |
| One component's state | a menu open/closed | `useState` | nobody else needs it |
| Page, filters | `/products/5`, `?page=2` | the **URL** | can be bookmarked and shared |
| Form input | admin product form | **TanStack Form** | it handles typing, checks and errors |
| Theme | light / dark | **Context** (LEARN-12) | small and rarely changes |

**A quick test:** "Do several faraway components need it, and does it belong to the browser (not the server)?" Both
yes → Redux. Otherwise → something simpler.

---

## Part 4: the big recap (all 6 lessons)

### The whole journey of one click

```
① You click "Add to cart"                                         AddToCartButton.tsx (lesson 5)
② dispatch(addToCart(product))  → the form is handed in            useAppDispatch     (lesson 5)
③ the listener middleware is first in line                         store.ts           (lesson 4)
④ the reducer applies the rule (stock limit, quantity 1 …)         cartSlice.ts       (lesson 3)
⑤ Immer gives a new cart object                                    (lesson 3)
⑥ the listener: new cart !== old cart → saveCart → localStorage    store.ts + cart.ts (lessons 4, 2)
⑦ each useAppSelector asks again; changed answers → redraw         button, badge      (lesson 5)
⑧ next visit: loadCart() + Zod check → preloadedState              cart.ts + store.ts (lessons 2, 4)
```

### Every file, one line each

| File | Job | Lesson |
|---|---|---|
| `cart.ts` | what a cart item looks like (Zod), load / save `localStorage` | 2 |
| `cartSlice.ts` | the rules (reducers), the form makers (actions), the questions (selectors) | 3 |
| `store.ts` | builds the store, starts from the saved cart, auto-saves | 4 |
| `main.tsx` | `<Provider>` makes the store reachable from every component | 4 |
| `hooks.ts` | typed `useAppSelector` and `useAppDispatch` | 5 |
| components | read with `useAppSelector`, ask for changes with `dispatch` | 5 |
| `cartSlice.test.ts` | proves the rules work | 6 |

### The Redux words, in one sentence each

| Word | One sentence |
|---|---|
| **Store** | the one box that holds the shared state |
| **State** | what's in the box right now: `{ cart: { items: […] } }` |
| **Action** | a form describing what should happen: `{ type, payload }` |
| **Action creator** | a function that fills in the form: `addToCart(product)` |
| **Dispatch** | hand the form to the store |
| **Reducer** | the rule: old state + action → new state; pure, no errands |
| **Slice** | one part of the state with its reducers, actions and selectors (`createSlice`) |
| **Selector** | a question about the state: "how many items?" |
| **Middleware** | code that sees every action on the way in |
| **Listener** | runs a side effect (saving) after a matching change |
| **Provider** | connects the store to React |

---

## Final quiz

1. What are the two inputs and the one output of a reducer?
2. Why don't reducer tests need a browser or a store?
3. In test 9, why is the selector called with `{ cart }`?
4. In Redux DevTools, an action appears but the **Diff** is empty. What does that mean?
5. Where do the products from the server live, and why not in Redux?
6. You add a "recently viewed products" list that the header and the home page both show. Redux, or something else?

<details>
<summary>Answers</summary>

1. In: the old state and an action. Out: the new state.
2. A reducer is a pure function. You call it with a state and an action and check what it returns.
3. Selectors read the **whole** store state and look inside `state.cart`, so the test builds that same shape.
4. The action reached the reducer, but the reducer changed nothing (e.g. the stock limit was already reached).
5. In TanStack Query. It's server data; Query already handles loading, errors and caching, and a copy in Redux could
   get out of date.
6. Redux is a good fit: it's browser-side data (what **you** viewed) and two faraway components need it. (Like the
   cart, it could also be saved with a listener.)

</details>

---

🎉 That's the end of the Redux lessons. Next in the project: **step 10e, component tests** with React Testing Library
and MSW, which test what Part 1 couldn't: real clicks on real buttons.
