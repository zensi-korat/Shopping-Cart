# LEARN 15 · Redux lesson 2: the cart's data (`cart.ts`)

File: `src/features/shop/cart/cart.ts` (32 lines). Previous: [lesson 1, the big picture](LEARN-15-redux-1-big-picture.md).

Before writing any Redux code, you decide **what the data looks like**. This file does exactly that, plus two
small helpers to save and load the cart. It contains **no Redux at all**, which is on purpose (section 7).

---

## 1. The whole file

```ts
 1  import { z } from 'zod'
 2  import { STORAGE_KEYS } from '@/constants/storageKeys'
 3
 4  const cartItemSchema = z.object({
 5    id: z.number(),
 6    title: z.string(),
 7    price: z.number(),
 8    thumbnail: z.string(),
 9    stock: z.number(),
10    quantity: z.number().int().positive(),
11  })
12
13  export type CartItem = z.infer<typeof cartItemSchema>
14  export type CartState = { items: CartItem[] }
15
16  // localStorage may hold anything (an old shape, hand-edited data), so it's checked like an API response.
17  export function loadCart(): CartState {
18    try {
19      const items = z.array(cartItemSchema).parse(JSON.parse(localStorage.getItem(STORAGE_KEYS.cart) ?? '[]'))
20      return { items }
21    } catch {
22      return { items: [] }
23    }
24  }
25
26  export function saveCart(cart: CartState) {
27    try {
28      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart.items))
29    } catch {
30      // Storage full or blocked (private mode): the cart still works, it just won't survive a refresh.
31    }
32  }
```

Three parts: **the storage key** (line 2), **the shape** (lines 4–14), **loading** (17–24), **saving** (26–32).

## 2. Line 2: the storage key

```ts
import { STORAGE_KEYS } from '@/constants/storageKeys'
```

`localStorage` is a small key → text store inside the browser, kept per website even after you close the tab. Think
of it as a set of labelled drawers. The cart's drawer is labelled `'shop-cart'`.

That label lives in `src/constants/storageKeys.ts`, the one list of **every** `localStorage` key in the app:

```ts
// Every localStorage key in the app, in one place so two features can never use the same name.
export const STORAGE_KEYS = {
  cart: 'shop-cart',
  theme: 'shop-theme',
} as const
```

- **Why one list?** Two features could pick the same name by accident (`'shop-data'`, say) and overwrite each other's
  data, with no error. With every key side by side, that's easy to spot. It's the same idea as `ROUTES` (every page
  path) and `QUERY_KEYS` (every cache key) in the same folder, and the project rule says so (CLAUDE.md: "`localStorage`
  keys only in `@/constants/storageKeys`").
- **`as const`**: makes the values exact and read-only. The type of `STORAGE_KEYS.cart` is the exact text
  `'shop-cart'`, not just any `string`, and nobody can reassign it.
- `loadCart` and `saveCart` both use `STORAGE_KEYS.cart`, so reading and writing can never use two different spellings.
- **The project rule:** every named constant, whatever kind, lives in `src/constants/` (CLAUDE.md). No file defines
  its own; it imports from there. That's why `cart.ts` has an import on line 2 and no `const` for the key.

## 3. Lines 4–11: one cart item, described with Zod

```ts
const cartItemSchema = z.object({
  id: z.number(),
  title: z.string(),
  price: z.number(),
  thumbnail: z.string(),
  stock: z.number(),
  quantity: z.number().int().positive(),
})
```

A **Zod schema** is a description of what valid data looks like: "an object with an `id` that's a number, a `title`
that's text…". Zod can then **check** any value against it (line 19).

Why these six fields?

| Field | Why the cart keeps it |
|---|---|
| `id` | to find the item again ("is the mug already in the cart?") and to link to `/products/1` |
| `title`, `thumbnail` | to draw the cart row (name and picture) |
| `price` | to show the price and add up the total |
| `stock` | to stop the **+** button and "Add to cart" at the stock limit |
| `quantity` | how many you want; the only field that isn't copied from the product |

The cart keeps a **copy (snapshot)** of these product fields. Then the cart page can draw everything **without asking
the server**: it opens instantly and even works with the server off. The cost: if an admin changes the price or stock
later, the cart still shows the old values (section 9).

`quantity: z.number().int().positive()` is stricter than the others: a whole number (`int`), above zero (`positive`).
A quantity of `0`, `-2` or `1.5` makes no sense, so data like that is rejected.

## 4. Lines 13–14: the TypeScript types

```ts
export type CartItem = z.infer<typeof cartItemSchema>
export type CartState = { items: CartItem[] }
```

- **`z.infer<typeof cartItemSchema>`** turns the schema into a TypeScript type, so you don't write the same fields
  twice. The result is exactly:
  ```ts
  type CartItem = { id: number; title: string; price: number; thumbnail: string; stock: number; quantity: number }
  ```
  Change the schema, and the type follows by itself.
- **`typeof cartItemSchema`**: `cartItemSchema` is a **value** (a real object at runtime). Types need a type, and
  `typeof` gives "the type of that value".
- **`CartState`**: the shape of the whole cart in Redux, an object with an `items` array. Why an object and not just
  an array? So more fields can be added later (a coupon code, say) without changing every place that reads it.

Both are exported because other files use them:

| Type | Used in |
|---|---|
| `CartItem` | `cartSlice.ts` (the actions' payload types), `AddToCartButton.tsx`, `CartView.tsx` |
| `CartState` | `cartSlice.ts` (the starting state), `cartSlice.test.ts` |

## 5. Lines 16–24: loading the cart

```ts
// localStorage may hold anything (an old shape, hand-edited data), so it's checked like an API response.
export function loadCart(): CartState {
  try {
    const items = z.array(cartItemSchema).parse(JSON.parse(localStorage.getItem(STORAGE_KEYS.cart) ?? '[]'))
    return { items }
  } catch {
    return { items: [] }
  }
}
```

Line 19 does four things. Read it **from the inside out**:

| Step | Code | What it gives |
|---|---|---|
| 1 | `localStorage.getItem(STORAGE_KEYS.cart)` | the saved **text**, e.g. `'[{"id":1,"title":"Mug",…}]'`, or `null` on a first visit |
| 2 | `?? '[]'` | "if that was `null`, use the text `'[]'` instead" (an empty list) |
| 3 | `JSON.parse(…)` | turns the text back into a real JavaScript array |
| 4 | `z.array(cartItemSchema).parse(…)` | checks that it's an array of valid cart items; if yes, returns it, now **typed** as `CartItem[]` |

**Why check it with Zod?** `localStorage` can contain **anything**:
- a cart saved by an **older version** of the app, with different fields,
- text someone **edited by hand** in DevTools,
- broken text.

The project treats it like an API response: never trust it, check it.

**`try { … } catch { … }`**: two things on line 19 can **throw** an error:
- `JSON.parse('not json')` → `SyntaxError`
- `.parse(…)` on wrong data → `ZodError`

Either way, the `catch` block runs and returns an **empty cart**. A broken drawer never crashes the shop; at worst the
cart starts empty. (`catch` without `(error)` is allowed when you don't need the error.)

**Who calls it?** `store.ts`, once, when the app starts: `preloadedState: { cart: loadCart() }` (lesson 4). So the
cart you had yesterday is there when the page opens.

## 6. Lines 26–32: saving the cart

```ts
export function saveCart(cart: CartState) {
  try {
    localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart.items))
  } catch {
    // Storage full or blocked (private mode): the cart still works, it just won't survive a refresh.
  }
}
```

- **`JSON.stringify(cart.items)`**: `localStorage` stores **text only**, so the array is turned into text.
  `loadCart` does the reverse with `JSON.parse`.
- **Only `items` is saved**, not the `{ items }` wrapper. That's why `loadCart` reads an **array** and wraps it again
  with `return { items }`. The two functions must agree on this.
- **`try / catch` here too**: `setItem` can throw when storage is **full** or **blocked** (some private modes). The
  empty `catch` means "ignore it". The comment explains why that's fine: the cart still works in memory; it just
  won't survive a refresh.

**Who calls it?** The listener in `store.ts`, after every action that changed the cart (lesson 4). Components never
call `saveCart` themselves.

## 7. Why this file has no Redux in it

The project splits the cart module like every module (CLAUDE.md, folder structure):

| File | Holds | Redux? |
|---|---|---|
| `cart.ts` | the data shape, types, and helpers (load / save) | no |
| `cartSlice.ts` | the state changes: reducers, actions, selectors | yes |

Reasons:

1. **Reducers must stay pure** (lesson 1: the clerk does no errands). Reading and writing `localStorage` is an
   errand, a **side effect**. So it lives out here, and the store's listener calls it.
2. **Each file has one job**, so each is short and easy to read.
3. **Plain functions are easy to reuse and test** without setting up a store.

## 8. See it yourself

1. Add two products to the cart.
2. DevTools → **Application** → **Local Storage** → `http://localhost:5173` → key **`shop-cart`**. You'll see the
   text `saveCart` wrote: `[{"id":…,"title":…,"quantity":1}, …]`.
3. Double-click the value, change it to `hello`, and reload the page. The cart is **empty**, and the app didn't crash:
   `JSON.parse('hello')` threw, and `catch` returned `{ items: [] }`.
4. Try `[{"id":1}]` (valid JSON, wrong shape) and reload: empty again. This time Zod rejected it.

## 9. Limits

- **Snapshot prices and stock** (section 3): the cart doesn't notice later changes on the server. Checkout (step 9)
  is where the server should check real prices and stock again; never trust the browser's numbers for payment.
- **One browser only**: `localStorage` belongs to one browser on one device. Your phone has its own cart.
- **All or nothing**: one bad item makes `loadCart` throw away the **whole** cart, not just the bad item. Simple and
  safe; fine for a learning shop.

## 10. Quick check

1. Why does `loadCart` use `?? '[]'`?
2. Name two things on line 19 that can throw an error.
3. Why does the cart keep a copy of `title`, `price` and `thumbnail`?
4. Why isn't `saveCart` called inside the reducer?

<details>
<summary>Answers</summary>

1. On a first visit `getItem` returns `null`; `'[]'` makes it an empty list, so `JSON.parse` gets valid text.
2. `JSON.parse` (broken text) and Zod's `.parse` (wrong shape).
3. So the cart page can draw everything without asking the server: instant, and it works offline.
4. Saving is a side effect; reducers must be pure. The store's listener calls it after the state changed (lesson 4).

</details>

---

Next: **Lesson 3: the slice** (`cartSlice.ts`): reducers, actions, Immer and selectors.
