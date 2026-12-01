# LEARN 20, part 1: our own checkout page

**The big goal (parts 1–7):** today, Stripe's page asks for the address, the shipping choice and the promo code. We
are moving all of that into **our own** checkout page, so the shopper sees the real total in our shop and only goes to
Stripe to type the card.

**This part:** a new, simple `/checkout` page. Nothing new for the shopper to fill in yet. It's the empty house that
the next parts furnish.

Files: `src/constants/routes.ts`, `src/routes/AppRoutes.tsx`, new `src/pages/CheckoutPage.tsx`, new
`src/features/shop/checkout/components/CheckoutView.tsx`, `CartView.tsx`, `CartPage.tsx`, `CheckoutButton.tsx`.

---

## 1. The journey, before and after

Before:

```
Cart ──[Checkout]──▶ Stripe
```

Now:

```
Cart ──[Checkout]──▶ /checkout (our page) ──[Continue to payment]──▶ Stripe ──▶ /checkout/success
```

One extra stop. Paying still works exactly like before: the "Continue to payment" button is the same button the cart
used to have.

## 2. A new page = three small changes

Every new page in this app needs the same three things (LEARN-03):

**a. Its address**, in `src/constants/routes.ts`:

```ts
checkout: '/checkout',
```

**b. The page component**, in `src/pages/CheckoutPage.tsx`:

```tsx
export function CheckoutPage() {
  const items = useAppSelector(selectCartItems)

  return (
    <>
      <PageHeader title="Checkout" />
      <CheckoutView items={items} />
    </>
  )
}
```

**c. A line in the route table**, in `src/routes/AppRoutes.tsx`:

```tsx
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
...
<Route path={ROUTES.checkout} element={<CheckoutPage />} />
```

`lazy` means the page's code is only downloaded the first time someone opens it (LEARN-14).

## 3. The page is the meeting point

The checkout page needs **two modules**:

- the **cart** module knows what's in the cart (`selectCartItems`, from Redux),
- the **checkout** module knows how to show it and how to pay (`CheckoutView`, `CheckoutButton`).

Our rule: a module may not import another module (LEARN-10). So `CheckoutView` does **not** read the cart itself.
Instead the **page** reads the cart and hands the items over as a prop:

```
CheckoutPage
  ├─ reads the cart:  useAppSelector(selectCartItems)     ← cart module
  └─ passes it on:    <CheckoutView items={items} />       ← checkout module
```

Picture a waiter: the kitchen (cart) and the table (checkout) never talk directly; the waiter (page) carries the
plates.

## 4. `CheckoutView`: what it shows

```tsx
// What the page passes in from the cart: enough to show each line. The server still looks up the real prices.
type CheckoutLine = CheckoutItem & { title: string; price: number; thumbnail: string }
```

- **`CheckoutItem`** is `{ id, quantity }` (from LEARN-18, what we send to the server).
- **`&`** means "and also": a `CheckoutLine` has `id` and `quantity` **and** `title`, `price`, `thumbnail`.
- The cart's items have all of these (and a few more, like `stock`). TypeScript only checks that the needed fields are
  there, so the page can pass the cart items straight in. This is why we don't need to import the cart's `CartItem`
  type here.

The view has three parts:

1. **Empty cart?** If someone types `/checkout` with nothing in the cart, it shows "Nothing to check out" and a link
   to the shop. That check comes first (an "early return").
2. **Left card, "Your items"**: picture, name, `2 × $9.99`, and the line total.
3. **Right card, "Order summary"**: number of items, the subtotal, a note that shipping and promo codes are still
   added on Stripe's page, the **Continue to payment** button and a **Back to cart** link.

Two totals are worked out with `reduce` (LEARN-15, lesson 3), the same way the cart's selectors do it:

```ts
const count = items.reduce((total, item) => total + item.quantity, 0)
const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0)
```

**This subtotal is only for showing.** The prices come from the cart's copy, which may be old. The server still looks
up the real prices when you pay (LEARN-18, section 5). In part 3 the server will calculate the summary for us.

## 5. The cart's button became a plain link

In LEARN-18 the cart had a `checkout` "slot" (a render prop) so the page could put the checkout module's pay button
inside the cart. Now the cart's button only **goes to another page**, so it's a normal link:

```tsx
<Button asChild size="lg" className="w-full">
  <Link to={ROUTES.checkout}>
    Checkout
    <ArrowRight data-icon="inline-end" />
  </Link>
</Button>
```

- **`asChild`**: the `Button` doesn't draw its own `<button>`; it gives its looks to the child, the `Link`. So it looks
  like a button but behaves like a link (you can open it in a new tab, for example).
- `ROUTES` is a shared place (`@/constants`), so the cart may use it without breaking the module rule. The slot isn't
  needed any more, so it was removed, and `CartPage` is back to just `<CartView />`.

**Rule of thumb:** use a **link** when something takes you to a page, and a **button** when it *does* something (adds
to cart, pays, deletes).

## 6. Try it

1. Add a few things to the cart, open the cart, click **Checkout** → you're on `/checkout` with your items listed.
2. Click **Continue to payment** → Stripe's page, exactly like before.
3. **Back to cart** → back to `/cart`.
4. Empty the cart and open `http://localhost:5173/checkout` → "Nothing to check out".

## 7. Limits (for now)

- The subtotal uses the cart's copy of the prices (fixed in part 3, when the server calculates it).
- The cart page checks the stock when it opens (LEARN-17); this page doesn't. The server checks it again when you pay,
  so a sold-out item still can't be bought.

**Next, part 2:** the form: email, delivery address, and a billing address with a "same as delivery" checkbox.
