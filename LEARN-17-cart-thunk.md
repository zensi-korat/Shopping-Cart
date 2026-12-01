# LEARN 17: a thunk asks the server before + and −

> **Read part 4 for the current code.** Parts 1–3 show how it grew: the browser first asked for each product and wrote
> the messages itself. Now the server decides and writes every message (`POST /api/cart/check`).

What changed: clicking **+** or **−** on a quantity counter now **asks the server** how many are really in stock
before changing the number. While it waits, a small spinner replaces the number. If the server can't be reached, a
toast shows its message.

Files: `src/features/shop/cart/cartSlice.ts` (the thunk), `cart.ts` (`pendingIds`), `QuantityStepper.tsx`,
`__tests__/cartSlice.test.ts`. The server didn't change: it already had `GET /api/products/:id`.

---

## 1. The problem it solves

When you add a product, the cart keeps a **copy** of its stock (LEARN-15 lesson 2, "snapshot"). Say you add a mug
when there are 10. Then an admin changes the stock to 2. The old cart still believes there are 10, so **+** would
let you go up to 10.

Now every **+** and **−** asks the server first: "how many mugs are there **right now**?"

## 2. Why a normal action isn't enough

A normal action is a **form**: `{ type, payload }`. It's handled **at once**, and a reducer must never wait or call a
server (lesson 3: the clerk does no errands).

But here we need to **wait for the server**. That's exactly what a **thunk** is for.

**Thunk, in one sentence:** instead of a form, you dispatch an **assistant** (a function) that can wait, call the
server, and hand in forms when it has the answer.

The thunk middleware that runs it was already in our store from the start (`getDefaultMiddleware()`, lesson 4). We
just never used it before.

## 3. The thunk (`cartSlice.ts`)

```ts
// The stock saved in the cart may be old (an admin can change it), so the server is asked before every change.
export const changeQuantity = createAsyncThunk.withTypes<{ rejectValue: string }>()(
  'cart/changeQuantity',
  async ({ id, quantity }: { id: number; quantity: number }, { rejectWithValue }) => {
    try {
      const product = await getProduct(id)
      return { id, quantity, stock: product.stock }
    } catch (error) {
      // An action may only carry plain data, not the ApiError itself, so we pass on its message.
      return rejectWithValue(getErrorMessage(error))
    }
  },
)
```

Piece by piece:

| Piece | Plain meaning |
|---|---|
| `createAsyncThunk(…)` | Redux Toolkit's way to make a thunk. You give it a **name** and an **async function** |
| `'cart/changeQuantity'` | the name. Its 3 actions get this name + `/pending`, `/fulfilled`, `/rejected` |
| `{ id, quantity }` | what the component sends: which item, and the number it wants |
| `await getProduct(id)` | **wait** for the server: `GET /api/products/5`. Same function the product page uses |
| `return { id, quantity, stock }` | the answer. It becomes the `payload` of the **fulfilled** action |
| `catch (error)` | the request failed (server off, product deleted…) |
| `rejectWithValue(…)` | "fail, and carry **this** value". It becomes the `payload` of the **rejected** action |
| `.withTypes<{ rejectValue: string }>()` | tells TypeScript the failure value is a **string** (same idea as `useAppSelector`'s `withTypes`) |

**Important:** the thunk does **not** change the cart itself. It only fetches and returns. The reducers make the
change (section 4).

### Why `rejectWithValue(getErrorMessage(error))`?

Redux keeps only **plain data** in actions (things that can become JSON). Our `ApiError` is a class instance, so
Redux Toolkit would squeeze it into a plain object, and `getErrorMessage` would no longer recognise it. The user
would see "Something went wrong" instead of the server's real message. So we turn it into the message **first**,
while it's still an `ApiError`, and pass on that text.

## 4. The three moments: `extraReducers`

When you dispatch `changeQuantity(…)`, Redux Toolkit sends **up to three forms by itself**:

```
dispatch(changeQuantity({ id: 5, quantity: 3 }))
   │
   ├─ at once:            cart/changeQuantity/pending      → spinner on
   │
   │   …the server takes ~0.5 s (our server waits on purpose, to make loading visible)…
   │
   ├─ if it worked:       cart/changeQuantity/fulfilled    → new number, fresh stock, spinner off
   └─ if it failed:       cart/changeQuantity/rejected     → spinner off, number unchanged
```

`reducers` (lesson 3) are for actions **this slice creates**. These three are created by the thunk, so they go in
**`extraReducers`**:

```ts
extraReducers: (builder) => {
  builder
    .addCase(changeQuantity.pending, (state, action) => {
      state.pendingIds.push(action.meta.arg.id)
    })
    .addCase(changeQuantity.fulfilled, (state, action) => {
      const { id, quantity, stock } = action.payload
      state.pendingIds = state.pendingIds.filter((pendingId) => pendingId !== id)
      const item = state.items.find((cartItem) => cartItem.id === id)
      if (!item) return
      // Sold out since it was added: a quantity of 0 isn't valid, so the item leaves the cart.
      if (stock === 0) {
        state.items = state.items.filter((cartItem) => cartItem.id !== id)
        return
      }
      item.stock = stock
      item.quantity = Math.min(Math.max(quantity, 1), stock)
    })
    .addCase(changeQuantity.rejected, (state, action) => {
      state.pendingIds = state.pendingIds.filter((pendingId) => pendingId !== action.meta.arg.id)
    })
},
```

- **`builder.addCase(action, reducer)`**: "when **this** action arrives, run **this** reducer". Same Immer rules as
  normal reducers: write `state.x = …` freely.
- **`action.meta.arg`**: what the component passed to the thunk (`{ id, quantity }`). Every one of the 3 actions has
  it, so `pending` and `rejected` know **which** item, even though they have no server answer.
- **pending**: put the id in the "waiting" list.
- **fulfilled**: take it out of the list, save the **fresh** stock, and set the quantity, kept between 1 and the stock.
  Example: you ask for 3, the server says the stock is 2, so you get **2**.
- **`if (!item) return`**: you might have removed the item while the server was answering. Then there's nothing to
  update.
- **Sold out (stock 0):** `Math.min(…, 0)` would give a quantity of **0**. Our Zod schema says quantity must be
  positive, so a saved 0 would make `loadCart` throw away the **whole** cart on the next visit (LEARN-15 lesson 2,
  "all or nothing"). So a sold-out item leaves the cart instead.
- **rejected**: only take it out of the list. The number stays as it was.

The old `setQuantity` reducer is **gone**: its rule ("between 1 and the stock") moved into `fulfilled`, and nothing
else used it.

## 5. `pendingIds`: "which items are waiting?" (`cart.ts`)

```ts
// pendingIds: items waiting for the server's stock check. Never saved: after a reload nothing is waiting.
export type CartState = { items: CartItem[]; pendingIds: number[] }
```

- A **list of ids**, not one true/false: you could click **+** on two different cards quickly, and both wait at once.
- `loadCart` now returns `{ items, pendingIds: [] }`: on a fresh page nothing is waiting.
- `saveCart` still saves **only** `items`, so the waiting list never reaches `localStorage`.

**Why keep this in Redux and not in `useState` inside the counter?** The catalogue is **virtualised** (LEARN-11): a
card that scrolls off screen is removed, and its `useState` is lost. Redux keeps the "waiting" mark even if the card
disappears and comes back.

A new selector reads it:

```ts
selectIsUpdating: (state, id: number) => state.pendingIds.includes(id),
```

Selectors can take an **extra argument** (`id`). Call it as `selectIsUpdating(state, item.id)`.

## 6. The counter (`QuantityStepper.tsx`)

```tsx
const updating = useAppSelector((state) => selectIsUpdating(state, item.id))

// unwrap() turns a failed request into a rejected promise, so we can show the server's message.
const changeTo = (quantity: number) =>
  dispatch(changeQuantity({ id: item.id, quantity }))
    .unwrap()
    .catch((message: string) => toast.error(message))
```

- **`updating`**: `true` while this item waits. It's a true/false value, so the counter redraws only when it flips
  (LEARN-15 lesson 5).
- **`dispatch(changeQuantity(…))`**: same `dispatch` as always, but now it gets a thunk. It returns a **promise**
  (something that finishes later).
- **`.unwrap()`**: normally that promise always "succeeds", even when the request failed (you'd have to inspect the
  action). `unwrap()` changes that: success gives the answer, failure **throws** the `rejectWithValue` value, here our
  message string.
- **`.catch((message) => toast.error(message))`**: show the server's own message, e.g. "Product not found".

The buttons:

```tsx
disabled={updating || item.quantity >= item.stock}       // +  (− and the bin: `updating ||` too)
onClick={() => void changeTo(item.quantity + 1)}
…
{updating ? <Loader2 aria-label="Checking stock" className="mx-auto size-4 animate-spin" /> : item.quantity}
```

- While waiting, **all** buttons are disabled. A double click can't send two requests for the same item.
- The number becomes a spinner. `aria-label` tells screen readers what's happening.
- `void` means "I'm not waiting for this promise here" (the `.catch` already handles failure).
- The **bin** (remove at 1) and the cart page's **Remove** button still use plain `removeFromCart`. Removing never
  needs the server's permission.

## 7. The full journey of one click

```
click +   (mug: quantity 1, saved stock 10)
  → dispatch(changeQuantity({ id: 1, quantity: 2 }))
  → pending:   pendingIds = [1]            → counter shows a spinner, buttons disabled
  → GET /api/products/1 …0.5 s…   server: { stock: 2, … }
  → fulfilled: payload { id: 1, quantity: 2, stock: 2 }
               quantity = min(max(2, 1), 2) = 2,  item.stock = 2,  pendingIds = []
  → listener:  cart changed → saveCart   (lesson 4)
  → counter shows 2, and + is now disabled (2 >= 2)
```

(The listener also saves after `pending`, because the cart object changed. Harmless: it saves the same items again.)

## 8. Tests (`cartSlice.test.ts`)

The thunk's three action creators can be called **by hand**, so reducers are still tested without a server:

```ts
changeQuantity.pending('request-1', { id: 1, quantity: 2 })                           // (requestId, arg)
changeQuantity.fulfilled({ id: 1, quantity, stock }, 'request-1', { id: 1, quantity }) // (payload, requestId, arg)
changeQuantity.rejected(null, 'request-1', { id: 1, quantity: 2 })                    // (error, requestId, arg)
```

`requestId` is a unique id Redux Toolkit gives each call; in a test, any text works.

Three new tests replaced the old `setQuantity` one:
- **pending** marks the item as updating; **rejected** clears it and leaves the quantity alone.
- **fulfilled** keeps the quantity between 1 and the **server's** stock (ask 3, stock 2 → 2).
- **fulfilled** with stock 0 removes the item.

`toMatchObject({ quantity: 2, stock: 3 })` = "has **at least** these fields with these values" (other fields may be
there too).

What isn't tested yet: the thunk really calling the server. That needs a pretend server (MSW), which is step 10e-2.

## 9. Try it yourself

1. Add a product to the cart and click **+**. You'll see the spinner for about half a second.
2. Open **Admin**, set that product's stock to **1**. Go back and click **+**. The server says 1, so the number
   stays at **1** and **+** turns grey.
3. Set the stock to **0** and click **+**: the item leaves the cart.
4. Stop the server (`npm run server`'s terminal, Ctrl+C) and click **+**. A red toast shows the error message, and the
   number stays the same. Start it again afterwards.
5. With **Redux DevTools** open (LEARN-15 lesson 6), watch the `cart/changeQuantity/pending` and `…/fulfilled`
   actions appear.

## 10. Limits

- **One request per click.** Clicking **+** five times means five requests (one after another, since the buttons
  wait). Fine for a learning shop.
- **The price isn't refreshed**, only the stock. The server must still check prices at checkout (step 9).
- **No message when the stock was lowered.** The number just drops to the stock. A toast like "Only 2 left" would be
  a small refinement.
- **"Add to cart" doesn't ask the server.** It uses the stock from the product data that's already on screen, which
  was just loaded.
- **Thunk vs. TanStack Query:** the project normally uses TanStack Query for server data. Here the server only
  **answers a question** for a change to our own Redux cart, which is a fair use of a thunk. If the cart were stored
  **on** the server, TanStack Query would be the better tool.

## 11. Quick check

1. Why can't the reducer itself call the server?
2. What are the three actions `createAsyncThunk` sends?
3. Why do these go in `extraReducers`, not `reducers`?
4. What does `.unwrap()` change?
5. Why does a sold-out item leave the cart instead of getting quantity 0?

<details>
<summary>Answers</summary>

1. Reducers must be pure: no waiting, no errands. Calling the server is an errand, so a thunk does it.
2. `pending` (started), `fulfilled` (worked, with the answer), `rejected` (failed).
3. `reducers` are for actions the slice creates itself. These three come from the thunk.
4. A failed request makes the promise **throw** (with our message), so `.catch` can show a toast.
5. Zod says quantity must be positive. A saved 0 would make `loadCart` throw away the whole cart on the next visit.

</details>

---

## 12. Part 2: the cart page refreshes every stock when it opens

**The bug:** change a product's stock in **Admin**, open the cart: the cart still shows the old stock (and maybe a
quantity above it). Why? The admin change updates the **server**, and TanStack Query refreshes the **product**
data. But the cart's copy lives in **Redux**, and nobody told it. Part 1 only asked the server when you clicked
**+** or **−**.

**The fix:** a second thunk, run once when the cart page opens. It lowers any quantity above the new stock, and
the page **tells you** about it with a toast.

```ts
// Used when the cart page opens: an admin may have changed any item's stock since it was added.
export const refreshCart = createAsyncThunk.withTypes<{ state: { cart: CartState }; rejectValue: string }>()(
  'cart/refreshCart',
  async (_: void, { getState, rejectWithValue }) => {
    try {
      const items = getState().cart.items
      const products = await Promise.all(items.map((item) => getProduct(item.id)))
      // The old quantity and title go along, so the page can tell the shopper what changed.
      return items.map((item, index) => ({
        id: item.id,
        title: item.title,
        quantity: item.quantity,
        stock: products[index].stock,
      }))
    } catch (error) {
      return rejectWithValue(getErrorMessage(error))
    }
  },
)
```

| Piece | Plain meaning |
|---|---|
| `_: void` | this thunk needs **no input**, so you call it as `refreshCart()` |
| `getState()` | a thunk can **look at the store** first. Here: "which items are in the cart, and how many of each?" |
| `state: { cart: CartState }` | tells TypeScript what `getState()` returns (only the part we need) |
| `Promise.all([...])` | ask for **all** items **at the same time**, and wait until every answer is back. The answers come back **in the same order** as the items, so `products[index]` belongs to `items[index]` |
| `return items.map(…)` | the payload: for each item, its id, title, **old** quantity and the **new** stock |

Why send the **old** quantity along? The reducer will change it. Afterwards, the page can no longer see that it was
8 before. So the thunk takes a note of it **before** the change.

### One rule, two users: `applyStock`

Both thunks now need the same rule ("never above the stock; sold out leaves the cart"). A helper is allowed once it
has a second user, so the rule moved into one function in `cartSlice.ts`:

```ts
function applyStock(state: CartState, id: number, stock: number, quantity?: number) {
  …
  item.quantity = Math.min(Math.max(quantity ?? item.quantity, 1), stock)
}
```

`quantity?` is **optional**. `changeQuantity` passes the number you asked for; `refreshCart` passes none, so `??`
keeps the item's current quantity and only lowers it if the stock dropped.

```ts
.addCase(refreshCart.fulfilled, (state, action) => {
  for (const { id, stock } of action.payload) applyStock(state, id, stock)
})
```

### `CartView.tsx`: run it when the page opens, when you come back to the tab, and say what changed

```tsx
useEffect(() => {
  const refresh = () =>
    dispatch(refreshCart())
      .unwrap()
      .then((updates) => {
        for (const { id, title, quantity, stock } of updates) {
          // The id stops a second toast for the same item (StrictMode runs this effect twice in development).
          if (stock === 0) toast.warning(`"${title}" is sold out and was removed from your cart.`, { id })
          else if (quantity > stock)
            toast.warning(`Only ${stock} of "${title}" left, so your cart now has ${stock}.`, { id })
        }
      })
      .catch((message: string) => toast.error(message))

  void refresh()
  // The stock may change in another tab (e.g. Admin), so check again whenever you come back to this one.
  window.addEventListener('focus', refresh)
  return () => window.removeEventListener('focus', refresh)
}, [dispatch])
```

- **`refresh`**: one small function that asks the server and shows the messages. It's used twice, so it has a name.
- **`void refresh()`**: run it **once** when the cart page appears.
- **`window.addEventListener('focus', refresh)`**: run it **again** every time this tab or window becomes active.
  Example: the cart is open in one tab, you change the Apple's stock from 4 to 16 in Admin in another tab, and you
  click back on the cart tab. `focus` fires, the cart asks the server, and **+** is enabled again (up to 16).
  TanStack Query does the same for its own data ("refetch on window focus").
- **`return () => window.removeEventListener(…)`**: the **cleanup**. When you leave the cart page, the listener is
  removed, so it stops asking. Without it, every visit to the cart would add one more listener, and they'd keep
  running even on other pages.
- **`[dispatch]`**: `dispatch` never changes, so the effect is set up once per visit.
- `.unwrap().then((updates) => …)`: when it worked, `updates` is the thunk's payload.
- **Stock went down** (8 in the cart, stock now 3): `quantity` > `stock`, so you see *"Only 3 of "Dior J'adore" left,
  so your cart now has 3."* The row shows **3**, and the total is updated.
- **Stock went up** (4 in the cart, stock now 16): no message, because nothing was taken away. The item's saved stock
  becomes 16, so **+** works again.
- **`{ id }`** on the toast: Sonner shows only **one** toast per id. In development, React's `StrictMode` runs effects
  **twice** on purpose (to catch bugs), so without the id you'd see every message twice. The production build runs
  it once.

### Test

`refreshCart.fulfilled(stocks, 'request-1')` is called by hand (no `arg`, since the thunk takes none). Cart: 2 mugs +
1 pen. Server says: mug stock 1, pen stock 0. Result: 1 mug, no pen.

### Limits of part 2

- **One request per item.** A cart with 20 items sends 20 requests. A real shop would have one endpoint that takes
  all the ids at once.
- ~~**A deleted product breaks the refresh.**~~ Fixed in part 3.
- **Only on open and on focus.** If you keep looking at the cart tab while the stock changes somewhere else, it
  won't update until you switch away and back. Live updates would need the server to push changes (WebSockets).
- **`focus` fires often**, for example when you click back from DevTools. Each time is one request per item; fine
  for a small cart.
- **Only the cart page refreshes.** A card or product page counter keeps its copy until you click **+** / **−**
  there (which asks the server).

---

## 13. Part 3: a deleted product, and clearer messages

**The bug (from real testing):** the cart had Gucci (10), the bed (11), Dolce Shine (9) and Apple (16). Dolce Shine
had been **deleted in Admin**. On every check:

- the server answered **404 "Product not found"** for product 9 (the red `9` in the Network tab),
- `Promise.all` is **all or nothing**: one failure → the whole check fails → **no** item was updated, not even the
  Apple (stock 12 on the server, but **+** stayed disabled),
- the toast said only "Product not found" (which product?), and showed again on every check.

### Fix 1: a deleted product counts as sold out (`cartSlice.ts`)

```ts
// A product deleted in Admin answers 404. For the cart that's the same as sold out: the item leaves the cart.
async function getStock(id: number) {
  try {
    return (await getProduct(id)).stock
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return 0
    throw error
  }
}
```

- **404** means "this product doesn't exist any more". We answer **stock 0**, and `applyStock` (part 2) already removes
  items with stock 0. So **one** missing product no longer breaks the others.
- **`throw error`**: any **other** failure (server off: status 0, a server bug: 500) is passed on. Then the check
  fails as before, because we really don't know the stock.
- `error.status`: every `ApiError` carries the HTTP status (LEARN-08).
- Both thunks use it: `refreshCart` (`Promise.all(items.map((item) => getStock(item.id)))`) and `changeQuantity`
  (clicking **+** on a deleted product removes it).

### Fix 2: messages that say what happened (`constants/messages.ts`, `cart.ts`)

All cart texts live with the other messages (the constants rule):

```ts
export const CART_MESSAGES = {
  removed: (title: string) => `"${title}" is no longer available and was removed from your cart.`,
  lowered: (title: string, stock: number) => `Only ${stock} of "${title}" left, so your cart now has ${stock}.`,
  checkFailed: (message: string) => `Couldn't check the stock in your cart. ${message}`,
  updateFailed: (title: string, message: string) => `Couldn't change "${title}". ${message}`,
}
```

They're **functions**, because each message needs a product name or number filled in.

The choice of message is a small **pure function** in `cart.ts`, so it has tests (`__tests__/cart.test.ts`):

```ts
// What to tell the shopper once the server's stock is applied; null when nothing was taken away.
export function getStockNotice({ title, quantity, stock }: StockCheck) {
  if (stock === 0) return CART_MESSAGES.removed(title)
  if (quantity > stock) return CART_MESSAGES.lowered(title, stock)
  return null
}
```

Two places use it, so it's one function instead of the same `if`s twice:

```tsx
// CartView.tsx: after refreshCart
for (const update of updates) {
  const notice = getStockNotice(update)
  // One toast per id: the check runs again on focus (and twice in development, StrictMode).
  if (notice) toast.warning(notice, { id: update.id })
}
…
.catch((message: string) => toast.error(CART_MESSAGES.checkFailed(message), { id: 'cart-check' }))
```

```tsx
// QuantityStepper.tsx: after changeQuantity
.then(({ stock }) => {
  const notice = getStockNotice({ title: item.title, quantity, stock })
  if (notice) toast.warning(notice, { id: item.id })
})
.catch((message: string) => toast.error(CART_MESSAGES.updateFailed(item.title, message), { id: item.id }))
```

- Every toast has an **`id`**, so the same message never piles up (Sonner replaces a toast with the same id).
- The counter now also says so when **+** hit a lowered stock ("Only 4 of … left").

### Your case now

| Item | Server says | Result |
|---|---|---|
| Dolce Shine (9) | 404 → stock 0 | removed, toast: *"Dolce Shine Eau de" is no longer available…* |
| Apple (16), 3 in cart | stock 12 | stays 3, saved stock 12 → **+** works again |
| Gucci, bed | their stock | unchanged |

Checked with the real store and thunk (a fake server answering 404 for 9 and 12 for the Apple): the check succeeds,
and only the Apple is left with stock 12.

### What the red `products?skip=0&limit=20` lines are

Not errors from this change: those are TanStack Query requests that were **cancelled** on purpose (the admin
stock buttons call `cancelQueries` before an optimistic update, LEARN-07). DevTools shows cancelled requests in red.

---

## 14. Part 4: the server decides, and writes every message

**The rule:** messages come from the **server**, not the browser. Part 3 had the browser write them
(`CART_MESSAGES`, `getStockNotice`). That's gone. The project already worked this way for errors ("show the server's
own error messages"), and the checkout route already wrote its own *"Only 3 of … left"*.

### The new route (`server/index.ts`)

```ts
// The cart's own copy of each item. The title is only for the message: a deleted product has no title here any more.
const cartCheckInputSchema = z.object({
  items: z.array(z.object({ id: z.number().int(), title: z.string(), quantity: z.number().int().positive() })),
})

// The cart keeps an old copy of each product's stock, so it asks here what each item may have now, and why.
// quantity 0 = the item must leave the cart. message is set only when something changed.
app.post('/api/cart/check', (req, res) => {
  const result = cartCheckInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const items = result.data.items.map(({ id, title, quantity }) => {
    const product = products.find((item) => item.id === id)
    if (!product) {
      return { id, quantity: 0, stock: 0, message: `"${title}" is no longer available and was removed from your cart.` }
    }
    if (product.stock === 0) {
      return { id, quantity: 0, stock: 0, message: `"${product.title}" is sold out and was removed from your cart.` }
    }
    if (quantity > product.stock) {
      const message = `Only ${product.stock} of "${product.title}" left, so your cart now has ${product.stock}.`
      return { id, quantity: product.stock, stock: product.stock, message }
    }
    return { id, quantity, stock: product.stock, message: null }
  })
  res.json({ items })
})
```

The browser sends `{ items: [{ id, title, quantity }, …] }`. For each item the server answers:

| Case | `quantity` | `message` |
|---|---|---|
| product deleted | `0` (leave the cart) | *"… is no longer available and was removed from your cart."* |
| stock is 0 | `0` | *"… is sold out and was removed from your cart."* |
| asked for more than the stock | the stock | *"Only 8 of "Apple" left, so your cart now has 8."* |
| fine | as asked | `null` (nothing to say) |

- **Why `POST`** when it only reads? It sends a **list** in the body. A `GET` has no body.
- **Why send the title?** A deleted product isn't in the server's array any more, so the server can't know its name.
  The title is only used in that message, never for prices or stock.
- **One request for the whole cart** (part 2 sent one per item). "Deleted" is a normal answer here, not an error, so
  one missing product can't break the rest any more (part 3's problem is gone by design).
- Bad input gets Zod's message with `400`, like the other routes.

Checked with `curl`: Apple ×3 → `message: null`; Apple ×500 → quantity 8 + "Only 8 of "Apple" left…"; an unknown id →
quantity 0 + "… is no longer available…".

### The browser side

**`src/features/shop/cart/api/`**: the cart module now has its own API files (the module structure in CLAUDE.md):

```ts
// cartSchema.ts: the server's answer per item: quantity 0 = it leaves the cart; message is set only when something changed.
export const cartCheckSchema = z.object({
  items: z.array(z.object({ id: z.number(), quantity: z.number().int().min(0), stock: z.number(), message: z.string().nullable() })),
})

// cartApi.ts
export function checkCart(items: CartCheckInput[]) {
  return api('/api/cart/check', { method: 'POST', body: { items }, schema: cartCheckSchema })
}
```

**The thunks** just call `checkCart` and return the server's answer:

```ts
// changeQuantity: one item
const { items } = await checkCart([item])     // item = { id, title, quantity }
return items[0]

// refreshCart: the whole cart (nothing to ask when it's empty)
if (items.length === 0) return []
const result = await checkCart(items.map(({ id, title, quantity }) => ({ id, title, quantity })))
return result.items
```

**The reducer** no longer calculates anything. It applies the server's decision:

```ts
function applyCheck(state: CartState, { id, quantity, stock }: CartCheckItem) {
  if (quantity === 0) {
    state.items = state.items.filter((cartItem) => cartItem.id !== id)
    return
  }
  const item = state.items.find((cartItem) => cartItem.id === id)
  if (!item) return
  item.quantity = quantity
  item.stock = stock
}
```

**The components** show the server's `message` as it is:

```tsx
// CartView.tsx
for (const { id, message } of updates) if (message) toast.warning(message, { id })
…
.catch((message: string) => toast.error(message, { id: 'cart-check' }))

// QuantityStepper.tsx
.then(({ message }) => {
  if (message) toast.warning(message, { id: item.id })
})
.catch((message: string) => toast.error(message, { id: item.id }))
```

Removed: `getStock`, `applyStock`, `getStockNotice` (and its test), `CART_MESSAGES`.

### The one exception

If the server is **off**, it can't send anything. Then `getErrorMessage` shows our own fallback, "Can't reach the
server. Is `npm run server` running?" (`UNREACHABLE_MESSAGE`, LEARN-08). There's no way around that one.

### Server first, browser second

This is how real shops work: the browser only **shows** what the server decided. The server owns the stock, so it's
the only one that can say how many you may have. Checkout (step 9) checks again before taking money.
