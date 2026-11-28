# LEARN 15 · Redux lesson 1: the big picture

A slow, step-by-step series on Redux, using only this project's real code. `LEARN-06` is the short summary written
when the cart was built; these lessons go deeper.

| Lesson | Topic | Files |
|---|---|---|
| **1** | **The big picture**: why Redux exists, the 6 key words, what happens when you click "Add to cart" | none yet, just ideas |
| 2 | The cart's **data**: its shape, types, saving and loading | `cart.ts` |
| 3 | The **slice**: reducers, actions, Immer, selectors | `cartSlice.ts` |
| 4 | The **store**: how it's built, middleware, auto-saving | `store.ts`, `main.tsx` |
| 5 | **Components**: reading and changing the cart, and when they re-render | `hooks.ts`, `AddToCartButton.tsx`, `CartView.tsx`, `ShopLayout.tsx` |
| 6 | **Testing** the slice, Redux **DevTools**, what Redux is _not_ for, and a recap quiz | `cartSlice.test.ts` |

---

## 1. The problem Redux solves

Three places in the shop need the cart, and they're **far apart** in the component tree:

```
ShopLayout ─── header ─── Cart button with the badge "3"      ← reads the count
    │
    └── <Outlet /> ── ProductPage ── AddToCartButton           ← adds items
                  └── CartPage ───── CartView                  ← shows, changes, removes items
```

`useState` lives **inside one component**, and the others can't see it. You could lift it to the top and pass it down
as props (the "prop drilling" from LEARN-12), but the cart is busy: add, change quantity, remove, clear, save. Passing
all of that through every layer gets messy fast.

**Redux's answer:** keep the cart **outside all components**, in one central place. Any component can **read** it, or
**ask** for a change.

## 2. A picture to keep in mind: a bank

| Redux word | In the bank | In our shop |
|---|---|---|
| **Store** | the bank: the one building that holds the money | the one object that holds all shared app state (`src/store/store.ts`) |
| **State** | your account balance right now | `{ cart: { items: [...] } }` |
| **Action** | a filled-in **form**: "deposit $50" | a plain object: `{ type: 'cart/addToCart', payload: { id: 1, … } }` |
| **Dispatch** | handing the form to the counter | `dispatch(addToCart(product))` |
| **Reducer** | the **clerk** with a rulebook: reads the form, works out the new balance | a function: `(old state, action) → new state` |
| **Selector** | asking "what's my balance?" | `selectCartCount(state)` → `3` |

The key rules, as in a bank:

1. **You never change the balance yourself.** You hand in a form (action), and only the clerk (reducer) changes it.
2. **The clerk follows fixed rules** and does nothing else: no phone calls, no errands. A reducer only calculates the
   new state from the old state + the action. Errands like saving to `localStorage` are done elsewhere (lesson 4).
3. **There's one bank**, so everyone sees the same balance.

## 3. The six words in code (a tiny preview)

```ts
// ACTION: a plain object that describes what happened
{ type: 'cart/addToCart', payload: { id: 1, title: 'Mug', price: 10, thumbnail: '…', stock: 3 } }

// ACTION CREATOR: a function that builds that object for you (Redux Toolkit makes these)
addToCart(product)   // → the object above

// REDUCER: old state + action → new state
(state, action) => { /* add the item, or +1 if it's already there */ }

// DISPATCH: send an action to the store
dispatch(addToCart(product))

// SELECTOR: read one piece of the state
selectCartCount(state)   // → 3

// STORE: holds the state, runs the reducer on every dispatch, tells components when it changed
```

The `type` is `'cart/addToCart'`: the slice's name (`cart`) + the reducer's name (`addToCart`). Redux Toolkit builds
that string for you, and you'll see it in DevTools.

## 4. One real click, step by step

Here's exactly what happens when you click **Add to cart** on a product page. You'll meet each line in the later
lessons.

```
① Click
   AddToCartButton:  onClick={() => dispatch(addToCart(product))}

② The action is built
   addToCart(product)  →  { type: 'cart/addToCart', payload: product }

③ dispatch hands it to the store

④ Middleware sees it first (like security at the bank door)
   our listener middleware notes "something might change"

⑤ The store runs the reducer
   cart reducer: is the mug already in the cart?
     yes → quantity + 1 (but never more than the stock)
     no  → push { ...mug, quantity: 1 }
   result: a NEW state object

⑥ The listener checks: is the new cart a different object from the old one?
   yes → saveCart() writes it to localStorage

⑦ The store tells every component that reads from it: "the state changed"
   each one re-runs its selector:
     ShopLayout:      selectCartCount → 2 → 3              changed → re-render → badge shows 3
     AddToCartButton: quantity of this product → 1 → 2    changed → "2 in your cart"
     (a component whose selected value didn't change does NOT re-render)
```

This is called **one-way data flow**: data always travels in one circle,
**component → action → reducer → new state → component**. It never goes backwards or sideways. That's what makes Redux
predictable: to know why the cart changed, look at which action was dispatched.

## 5. Redux vs Redux Toolkit vs React Redux

- **Redux** is the original idea and a small library. Writing it by hand was famously long: action-type constants,
  `switch` statements, copying objects by hand.
- **Redux Toolkit (RTK)** is the official, modern way. `createSlice` writes the action creators and type strings for
  you, lets you write simpler update code (Immer, lesson 3), and `configureStore` sets up good defaults, including
  DevTools.
- **React Redux** is the small bridge to React: `<Provider>`, `useSelector`, `useDispatch`.

The project uses `@reduxjs/toolkit` 2.x and `react-redux` 9.x.

## 6. Where Redux fits among the tools you know

| Data | Tool | Example here |
|---|---|---|
| Comes from the **server** | TanStack Query | products |
| **Shared, busy** client state | **Redux** | the **cart** |
| Shared, small, rarely changes | Context | theme |
| One component only | `useState` | number of grid columns |
| Belongs in the address | URL | product id in `/products/7` |

The cart is **client state**: it lives in your browser, and the server knows nothing about it until checkout. That's
why it's in Redux and not in TanStack Query.

## 7. Try it (optional, 2 minutes)

Install the **Redux DevTools** browser extension (Chrome or Firefox). Open the shop, then DevTools → **Redux** tab.
Click **Add to cart** and watch:

- a new line `cart/addToCart` appears (that's the **action**),
- the **Action** tab shows its `payload`,
- the **Diff** tab shows exactly what changed in the **state**.

`configureStore` turns this on automatically in development; no code was needed.

## 8. Quick check

1. Which part is allowed to change the state?
2. What does `dispatch` do?
3. Why aren't the products in Redux?

<details>
<summary>Answers</summary>

1. Only the **reducer**, when an action is dispatched.
2. It **sends an action** to the store, which runs it through the middleware and the reducer.
3. They are **server data**, so TanStack Query handles them (caching, refetching, loading and error states).

</details>

---

Next: **Lesson 2: the cart's data** (`cart.ts`), line by line.
