# LEARN 15 · Redux lesson 5: using the store in components

> **Update (LEARN-17):** `setQuantity` was replaced by the `changeQuantity` thunk, which asks the server for the
> fresh stock first. The ideas below are unchanged; see [LEARN-17](LEARN-17-cart-thunk.md) for the new code.

Files: `src/store/hooks.ts`, `src/features/shop/cart/components/AddToCartButton.tsx`,
`src/features/shop/cart/components/CartView.tsx`, `src/layouts/ShopLayout.tsx` (the badge). Previous:
[lesson 4, the store](LEARN-15-redux-4-store.md).

Lessons 2–4 built the bank. This lesson is about the **customers**: the components. A component only ever does two
things with Redux:

1. **Read** something from the store. Tool: `useAppSelector`.
2. **Ask for a change**. Tool: `useAppDispatch`.

That's all. If you understand these two hooks, you understand how React talks to Redux.

---

## 1. The bank picture, one more time

| Bank | Redux | Hook |
|---|---|---|
| Looking at your balance in the banking app | reading a value from the store | `useAppSelector` |
| The app **pings you** when *your* balance changes, and stays quiet otherwise | the component redraws only when *its* value changed | (`useAppSelector` does this for you) |
| Handing a form to the bank | sending an action | `useAppDispatch` |

Keep this table in mind. Everything below is just these three rows in real code.

---

## 2. `hooks.ts`: two ready-made tools (5 lines)

```ts
1  import { useDispatch, useSelector } from 'react-redux'
2  import type { AppDispatch, RootState } from './store'
3
4  export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
5  export const useAppSelector = useSelector.withTypes<RootState>()
```

### In plain words

- **Line 1:** React Redux gives us two hooks: `useDispatch` (send actions) and `useSelector` (read state).
- **Line 2:** the two types from lesson 4. `RootState` = "what the whole store looks like". `AppDispatch` = "what our
  `dispatch` can accept".
- **Lines 4–5:** make **our own copies** of the two hooks, with those types already attached.

### Why make copies at all?

The plain `useSelector` doesn't know what our store looks like. So in every component you'd have to write the type
yourself:

```ts
useSelector((state: RootState) => state.cart.items)   // plain hook: type written each time
useAppSelector((state) => state.cart.items)           // our hook: TypeScript already knows
```

With our copy, TypeScript knows `state` has a `cart` with `items`. A typo like `state.crat` turns red in your editor.

**Rule for this project:** components always use `useAppSelector` and `useAppDispatch`, never the plain ones.

---

## 3. Reading: `useAppSelector`

### What it does

You give it a small function: "from the whole store, give me **this one thing**". It gives the thing back.

```ts
const count = useAppSelector(selectCartCount)
```

Say it out loud: *"count = from the store, select the cart count."*

`selectCartCount` is one of the **selectors** from lesson 3. A selector is just a function that reads the state and
returns one answer.

### The important part: when does the component redraw?

`useAppSelector` quietly does this **after every action** in the whole app:

1. Run your selector again.
2. Compare the new answer with the old answer, using `===` ("exactly the same?").
3. **Same?** Do nothing. **Different?** Redraw this component.

Example: the cart has 3 items, so the badge shows **3**. You click **Clear cart** → the selector now says **0**.
`3 === 0` is false, so the header redraws and the badge disappears.

Another example: you toggle the dark theme. That's not a Redux action at all, so the store doesn't change and the cart
answers can't change either. And even for a cart action that **changes nothing** (like **+** when you're already at the stock limit), the
answer stays the same, so nothing redraws.

**That's the big win of Redux:** each component only redraws when **its own** answer changes.

---

## 4. Asking for a change: `useAppDispatch`

```ts
const dispatch = useAppDispatch()
…
onClick={() => dispatch(addToCart(product))}
```

Two steps, read from the inside out:

1. `addToCart(product)` **fills in the form**: `{ type: 'cart/addToCart', payload: product }`. It changes nothing yet.
2. `dispatch(…)` **hands the form to the bank**. Now the reducer runs and the cart changes.

Notice what the component **doesn't** do: it doesn't change the cart itself, it doesn't save to `localStorage`, it
doesn't tell the header to update. It just hands in the form. The store does the rest (lesson 4).

`useAppDispatch()` gives you the store's `dispatch` function. Call it once at the top of the component, then use it in
any click handler.

---

## 5. `AddToCartButton.tsx`, line by line

This is the button on the product page.

```tsx
 9  type AddToCartButtonProps = Readonly<{ product: Omit<CartItem, 'quantity'> }>
10
11  export function AddToCartButton({ product }: AddToCartButtonProps) {
12    const dispatch = useAppDispatch()
13    const inCart = useAppSelector((state) => selectCartItems(state).find((item) => item.id === product.id)?.quantity ?? 0)
14
15    let label = 'Add to cart'
16    if (product.stock === 0) label = 'Out of stock'
17    else if (inCart >= product.stock) label = 'All stock is in your cart'
18
19    return (
20      <div className="flex flex-wrap items-center gap-3">
21        <Button
22          size="lg"
23          className="h-11 px-5"
24          disabled={inCart >= product.stock}
25          onClick={() => dispatch(addToCart(product))}
26        >
27          <ShoppingCart data-icon="inline-start" />
28          {label}
29        </Button>
30        {inCart > 0 && (
31          <Link to={ROUTES.cart} className="text-sm text-muted-foreground underline underline-offset-4">
32            {inCart} in your cart
33          </Link>
34        )}
35      </div>
36    )
37  }
```

**Line 9: the prop.** The button gets a `product`. `Omit<CartItem, 'quantity'>` means "a cart item, **without** the
`quantity` field": the product doesn't know a quantity yet, the cart decides that.

**Line 12:** get the `dispatch` tool.

**Line 13: "how many of THIS product are already in my cart?"** Read it in small pieces:

| Piece | In plain words |
|---|---|
| `selectCartItems(state)` | get the list of cart items |
| `.find((item) => item.id === product.id)` | look for this product in the list. Not there → `undefined` |
| `?.quantity` | if found, take its quantity. If `undefined`, stop and give `undefined` (no crash) |
| `?? 0` | if we got `undefined`, use `0` instead |

So `inCart` is always a **number**: `0`, `1`, `2`…

Why does this matter? Because of section 3: the button redraws **only when this number changes**. If you add a
*different* product somewhere, this button's number stays the same, so it doesn't redraw.

**Lines 15–17: pick the text.** Out of stock → "Out of stock". Already have all the stock in the cart → "All stock is
in your cart". Otherwise → "Add to cart".

**Line 24:** the button is greyed out when you already have all the stock.

**Line 25: the click.** Fill in the `addToCart` form with this product, hand it to the bank.

**Lines 30–34:** if at least one is in the cart, show a small link: "2 in your cart".

### How the button gets onto the product page

The product page belongs to the **products** module; the button belongs to the **cart** module. A module may not
import from another module (CLAUDE.md). So the **page** joins them:

```tsx
// src/pages/ProductPage.tsx
<ProductDetails id={Number(id)} actions={(product) => <AddToCartButton product={product} />} />
```

`ProductDetails` leaves an empty spot called `actions`, and the page puts the button in it.

---

## 6. `CartView.tsx`: the cart page

### The top part (lines 11–15)

```tsx
11  export function CartView() {
12    const dispatch = useAppDispatch()
13    const items = useAppSelector(selectCartItems)
14    const count = useAppSelector(selectCartCount)
15    const total = useAppSelector(selectCartTotal)
```

Three separate reads, one per thing the page needs:

| Line | Reads | Used for |
|---|---|---|
| 13 | the list of items | drawing one row per item |
| 14 | the number of items | "Items 3" in the summary |
| 15 | the total price | "Total $42.00" in the summary |

You can call `useAppSelector` as many times as you like. Each one watches its own answer.

Notice that **count** and **total** are never stored anywhere. The selectors **work them out** from the items every
time (lesson 3). So they can never be out of date.

### The empty cart (lines 17–30)

```tsx
17    if (items.length === 0) {
18      return ( … "Your cart is empty" … "Browse products" … )
30    }
```

No items → show a friendly message and a link to the shop, and stop there.

### The full cart (lines 32–65)

- Lines 36–38: `items.map(…)` draws one `<CartRow>` per item. `key={item.id}` helps React tell the rows apart.
- Lines 51 and 55: show `count`, and `total` formatted as money.
- Line 59: **Clear cart** button: `dispatch(clearCart())`.

`clearCart()` needs **no payload**: "empty everything" needs no extra information. But you still write the `()`,
because `clearCart` is the form-maker, and `clearCart()` is the filled-in form.

### `CartRow` (lines 70–121): one row in the cart

```tsx
70  function CartRow({ item }: CartRowProps) {
71    const dispatch = useAppDispatch()
72    const changeQuantity = (quantity: number) => dispatch(setQuantity({ id: item.id, quantity }))
```

- **`CartRow` doesn't read the store.** It gets its `item` as a **prop** from `CartView`, which already read the list.
  No need to read it twice.
- **But it does dispatch.** Each row has its own buttons, so it takes `dispatch` itself. (Passing `dispatch` down as a
  prop would also work, but the hook is shorter.)
- **Line 72:** a small helper so the **−** and **+** buttons don't repeat the same long line. It fills in a
  `setQuantity` form with **two** pieces of information: which item (`id`) and the new number (`quantity`).

The three buttons in a row:

| Button | Code | Greyed out when |
|---|---|---|
| **−** | `changeQuantity(item.quantity - 1)` | quantity is 1 (use Remove instead) |
| **+** | `changeQuantity(item.quantity + 1)` | quantity has reached the stock |
| **Remove** | `dispatch(removeFromCart(item.id))` | never |

The greyed-out buttons are just for a nicer screen. The **real** safety is in the reducer (lesson 3): `setQuantity`
keeps the number between 1 and the stock, whatever a component sends.

---

## 7. `ShopLayout.tsx`: the badge in the header

```tsx
17  const cartCount = useAppSelector(selectCartCount)
…
46  <NavLink to={ROUTES.cart} aria-label={`Cart, ${cartCount} items`}>
47    <ShoppingCart data-icon="inline-start" />
48    <span className="hidden sm:inline">Cart</span>
49    {cartCount > 0 && (
50      <Badge className="absolute -top-2 -right-2 h-5 min-w-5 px-1 tabular-nums">{cartCount}</Badge>
```

- **Line 17:** one read, the count. The header only reads; it never dispatches.
- **Line 49:** no badge when the cart is empty.
- **Line 46:** `aria-label` says "Cart, 3 items" for screen readers, which can't see the little number.

This is the place where Redux really helps. The header and the product page are **far apart** in the component tree.
Without Redux, the count would have to travel through many components as props (prop drilling, lesson LEARN-12).
With Redux, the header just asks the store directly.

---

## 8. One click, who redraws?

You're on a product page. The cart is empty. You click **Add to cart** on the mug.

| Component | Its answer before | Its answer after | Redraws? |
|---|---|---|---|
| `AddToCartButton` (mug) | `inCart` = 0 | `inCart` = 1 | **yes**: shows "1 in your cart" |
| `ShopLayout` | `cartCount` = 0 | `cartCount` = 1 | **yes**: the badge appears |

Now you click **Add to cart** again, but the mug only has 1 in stock (the button would already be grey, but imagine
it wasn't):

| Component | Before | After | Redraws? |
|---|---|---|---|
| `AddToCartButton` | 1 | 1 | no |
| `ShopLayout` | 1 | 1 | no |

The reducer changed nothing, so every answer stays the same and **nothing redraws**. And the cart isn't saved
either (the listener from lesson 4 saw the same object).

---

## 9. Two mistakes to avoid

### Mistake 1: forgetting `dispatch`

```ts
onClick={() => addToCart(product)}            // ❌ fills in the form, never hands it in. Nothing happens.
onClick={() => dispatch(addToCart(product))}  // ✅
```

No error, no warning, just a button that does nothing. If a Redux button "does nothing", check for this first.

### Mistake 2: a selector that builds something new every time

```ts
useAppSelector((state) => state.cart.items.map((item) => item.title))  // ❌ a brand-new array every time
```

`.map` makes a **new** array on every call. A new array is never `===` the old one, even with the same contents. So
this component would redraw after **every** action in the app. React Redux prints a warning in the browser console
in development when it spots this.

Fix: select something that already exists (`selectCartItems`), or a plain number or text (like `inCart`), and do the
`.map` in the component.

---

## 10. Summary in four lines

- `useAppSelector(fn)`: read **one** thing. The component redraws only when that thing changes.
- `useAppDispatch()`: get `dispatch`. `dispatch(action())` asks for a change.
- Components **never** change the cart directly and **never** save it. They read, and they ask.
- Values like the count and the total are **worked out** by selectors, never stored.

---

## 11. Try it yourself

1. Install the **React Developer Tools** browser extension. In its ⚙️ settings, tick **"Highlight updates when
   components render"**.
2. Open a product page and click **Add to cart**. Watch which parts of the screen flash: the button area and the
   header.
3. Click the theme button. The theme isn't Redux; it's Context (LEARN-12), so different parts flash.

## 12. Quick check

1. Which hook do you use to **read** from the store, and which to **change** it?
2. Why do we use `useAppSelector` instead of the plain `useSelector`?
3. When does a component that uses `useAppSelector` redraw?
4. What happens if you write `onClick={() => clearCart()}`?
5. Why doesn't `CartRow` call `useAppSelector`?

<details>
<summary>Answers</summary>

1. Read: `useAppSelector`. Change: `useAppDispatch`, then `dispatch(someAction())`.
2. It already knows the store's type (`RootState`), so `state` is typed and typos are caught.
3. Only when the answer of its selector is different (`!==`) from the last answer.
4. Nothing. The form is filled in but never handed to the store. You need `dispatch(clearCart())`.
5. `CartView` already read the items and hands each row its `item` as a prop. Reading it again isn't needed.

</details>

---

Next: **Lesson 6 (last one): testing and tools**: testing the slice (`cartSlice.test.ts`), Redux DevTools, what
Redux is **not** for, and a final recap.
