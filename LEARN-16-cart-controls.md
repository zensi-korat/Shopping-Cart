# LEARN 16: add to cart from the catalogue, and a quantity counter

> **Update (LEARN-17):** `setQuantity` was replaced by the `changeQuantity` thunk, which asks the server for the
> fresh stock first. The ideas below are unchanged; see [LEARN-17](LEARN-17-cart-thunk.md) for the new code.

What changed:

- Every product card on the home page has an **Add to cart** button.
- After you add a product, the button becomes a **− n +** counter, on the card and on the product page.
- The header has an **Admin** link. The catalogue scrolls forever, so the footer link was hard to reach.

Files: `src/features/shop/cart/components/QuantityStepper.tsx` (new), `AddToCartButton.tsx`, `CartView.tsx`,
`src/features/shop/products/components/ProductList.tsx`, `src/pages/HomePage.tsx`, `src/pages/ProductPage.tsx`,
`src/layouts/ShopLayout.tsx`.

## 1. One counter, used in three places

The cart page already had a − / + counter built into `CartRow`. Now the home cards and the product page need one
too. A helper is allowed once it has a second user, so the counter moved into its own component, `QuantityStepper`:

```tsx
<QuantityStepper item={item} />                       // cart page: it has its own Remove button
<QuantityStepper item={item} removeAtOne />           // card: "−" at 1 removes the item
<QuantityStepper item={item} size="lg" removeAtOne /> // product page: bigger buttons
```

It takes the **cart item** (not the product) because that holds the `quantity` it shows and the `stock` it must
not go above. It dispatches the actions the slice already had (`setQuantity`, `removeFromCart`), so Redux didn't
change at all. The reducer still clamps the quantity between 1 and the stock, so the counter can't break the cart
even if a button were enabled by mistake.

`removeAtOne`: the cart page shows a separate "Remove" button, so there "−" simply stops at 1 (disabled). The card
has no room for one, so at 1 the "−" turns into a bin icon (`Trash2`) and removes the item. That takes the card back
to "Add to cart".

Accessibility: the counter is a `role="group"` named "Quantity of …". Each icon button has an `aria-label`
("One more Red Lipstick"), because an icon alone means nothing to a screen reader.

## 2. `AddToCartButton` changes into the counter

```tsx
const item = useAppSelector((state) => selectCartItems(state).find((cartItem) => cartItem.id === product.id))

if (!item) return <Button …>Add to cart</Button>        // not in the cart yet
if (!large) return <QuantityStepper item={item} removeAtOne />  // card
return ( …counter + "View cart" link… )                // product page
```

- **No `useState` for the number.** The number shown *is* the quantity in the cart, read with a selector. If
  you change it on the cart page and come back, the card shows the new number. Two copies of the same number
  (one in `useState`, one in Redux) would drift apart.
- **The selector returns an existing object** (`find` returns the item that's already in the state), so the
  component re-renders only when *that* item changes (see LEARN-15-5, `===` comparison).
- **`size` prop**: `'lg'` means "the product page": a taller button (`h-11`) and, once in the cart, a
  "View cart" link plus a note when all the stock is in your cart.

Why "add, then counter" instead of "pick 3, then press Add"? With the counter tied to the cart, there's one
number and one source of truth. A "pick then add" counter needs local `useState`, plus a rule for what happens when
the product is already in the cart. That design is a fine alternative if you prefer it: the reducer would need
`addToCart` to take a `quantity`.

## 3. The card: a button can't live inside a link

Before, the whole card was one `<Link>`. HTML doesn't allow a button inside a link (both are "interactive
content"). Clicking the button would also follow the link, and screen readers would read it all as one big link.

Now the `Card` is the outer box, and inside it:

```tsx
<Card>
  <Link …>picture, category, title, price, rating</Link>
  <CardContent>{actions(product)}</CardContent>
</Card>
```

- `has-[a:hover]:shadow-lg`: the card still lifts when you hover the link part. `has-[…]` is Tailwind's version of
  CSS `:has()`: "style me when something inside me matches".
- The focus ring is `ring-inset`, drawn inside the link, because the card's `overflow-hidden` would cut off a ring
  drawn outside.
- The virtualizer's `estimateSize` went from 420 to 480 because cards are taller now. It's only a first guess:
  `measureElement` measures the real rows anyway.

## 4. The page combines the modules (again)

`ProductList` lives in `shop/products` and must not import from `shop/cart` (the module rule, LEARN-10). So it
gets the same `actions` render prop that `ProductDetails` already has, and the **page** joins them:

```tsx
// HomePage.tsx
<ProductList actions={(product) => <AddToCartButton product={product} />} />
// ProductPage.tsx
<ProductDetails id={…} actions={(product) => <AddToCartButton product={product} size="lg" />} />
```

## 5. The Admin link

The home page loads more products every time you near the bottom, so you only reach the footer after all ~190
products. The "Store admin" link stays in the footer, and a `NavLink` to `ROUTES.admin.products` is now in the header
too. Without `end`, it's also marked active on `/admin/products/new` and the edit pages, which is what we want.

## Gotchas and limits

- The cart keeps a **snapshot** of `stock` from when you first added the item. If the admin later lowers the stock,
  the counter's limit is the old number until the item is removed and added again. Checkout (Stripe step) is where
  the server must check the real stock.
- The home card shows no "View cart" link. The header badge already shows the count.
