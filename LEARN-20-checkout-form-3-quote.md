# LEARN 20, part 3: the server works out the price (the "quote")

**This part:** the Order summary on `/checkout` now shows **Subtotal, Shipping and Total**, and the **server**
calculates all three. The page no longer adds up prices itself.

Files: `server/index.ts` (`priceCart`, `shippingOptions`, `POST /api/checkout/quote`),
`src/features/shop/checkout/api/checkoutSchema.ts`, `api/checkoutApi.ts`, new `hooks/useCheckoutQuote.ts`, new
`components/SummaryRow.tsx`, `components/CheckoutView.tsx`, `components/CheckoutResult.tsx`,
`src/constants/queryKeys.ts`.

---

## 1. Why ask the server?

In part 1 the page added up the subtotal from the **cart's copy** of the prices. That copy was saved when you clicked
"Add to cart", so it can be old. The page also didn't know about shipping or the $300 rule; only the server does.

So now the page asks the server: *"Here are my items. What does this cost?"* The server answers with its own prices.
Shops call this answer a **quote**: a price you're told before you pay.

```
CheckoutView ──POST /api/checkout/quote { items: [{ id, quantity }] }──▶ server
             ◀──── { subtotal, shipping: { name, price }, total } ───────┘
```

A quote is **only a calculation**: nothing is saved, nothing is sent to Stripe. That's why it even works without a
Stripe key.

## 2. One function for two routes: `priceCart`

The payment route (LEARN-18) already had a loop that finds each product, checks the stock and builds Stripe's
`line_items`. The quote needs **exactly the same checks**. Copying the loop would mean two places to keep in step, so
it became a function:

```ts
// Shared by the quote and the payment, so both check the cart the same way. Prices come from our own array.
// A thrown error with a status goes to the error handler at the bottom (Express 5).
function priceCart(items: z.infer<typeof checkoutInputSchema>['items']) {
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = []
  let subtotal = 0
  for (const { id, quantity } of items) {
    const product = products.find((item) => item.id === id)
    if (!product) throw Object.assign(new Error('A product in your cart is no longer available'), { status: 404 })
    if (quantity > product.stock) {
      throw Object.assign(new Error(`Only ${product.stock} of "${product.title}" left`), { status: 409 })
    }
    // Stripe counts in cents; Math.round because 19.99 * 100 is 1998.9999999999998 in JavaScript.
    const unitAmount = Math.round(product.price * 100)
    subtotal += unitAmount * quantity
    lineItems.push({ quantity, price_data: { currency: CURRENCY, unit_amount: unitAmount, product_data: { … } } })
  }
  return { lineItems, subtotal }
}
```

Three new ideas in there:

- **`z.infer<typeof checkoutInputSchema>['items']`**: "the type of `items` in the checked request body". We reuse
  the schema's type instead of writing `{ id: number; quantity: number }[]` again.
- **`throw` instead of `return res.status(…)`**: a helper function has no `res` to answer with. So it **throws** an
  error, and Express 5 hands every thrown error to our error handler, which already answers
  `res.status(error.status ?? …).json({ message })`. The shopper gets the same message as before.
- **`Object.assign(new Error(message), { status: 404 })`**: makes a normal `Error` and sticks a `status` on it, the
  field the error handler reads.

**The subtotal is now counted in cents**, from the same rounded `unitAmount` that Stripe charges. Adding up dollars
gives tiny float errors (`0.1 + 0.2` is `0.30000000000000004`); whole cents never do. `toDollars` turns it back at the
end.

Now the payment route is short:

```ts
const { lineItems, subtotal } = priceCart(result.data.items)
```

## 3. The $300 rule in one place: `shippingOptions`

```ts
function shippingOptions(subtotal: number) {
  return [subtotal >= FREE_SHIPPING_FROM * 100 ? SHIPPING.free : SHIPPING.standard, SHIPPING.express]
}
```

- `FREE_SHIPPING_FROM` is `300` (dollars); the subtotal is in cents, so we compare with `300 * 100`.
- The payment turns the list into Stripe's shape: `shipping_options: shippingOptions(subtotal).map(shippingRate)`.
  (`map(shippingRate)` is short for `map((option) => shippingRate(option))`.)
- The quote takes the **first** one, because that's the one Stripe's page selects. In part 4 the shopper will
  choose.

## 4. The new route

```ts
// What the order will cost, worked out from our prices. Nothing is saved and Stripe isn't asked.
app.post('/api/checkout/quote', (req, res) => {
  const result = checkoutInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const { subtotal } = priceCart(result.data.items)
  const shipping = shippingOptions(subtotal)[0]
  res.json({
    subtotal: toDollars(subtotal),
    shipping: { name: shipping.name, price: toDollars(shipping.price) },
    total: toDollars(subtotal + shipping.price),
  })
})
```

Real answers (tried with `curl`):

| Cart | Answer |
|---|---|
| 1 × $9.99 | `{"subtotal":9.99,"shipping":{"name":"Standard shipping","price":4.99},"total":14.98}` |
| 40 × $9.99 = $399.60 | `{"subtotal":399.6,"shipping":{"name":"Free shipping","price":0},"total":399.6}` |
| 9999 × the mascara | `409 {"message":"Only 99 of \"Essence Mascara Lash Princess\" left"}` |
| a deleted product | `404 {"message":"A product in your cart is no longer available"}` |

**Why POST if it only reads?** A GET request has no body, and the cart is a list of items. Putting it in the URL
works but gets long and messy. So we POST, and the comment says it changes nothing. This is common for "calculate
something from this data" requests.

## 5. The client side: schema → request → hook

Same three layers as every request in the app (LEARN-04):

```ts
// api/checkoutSchema.ts: what the answer must look like
export const checkoutQuoteSchema = z.object({
  subtotal: z.number(),
  shipping: z.object({ name: z.string(), price: z.number() }),
  total: z.number(),
})

// api/checkoutApi.ts: the only place that knows the URL
export function getCheckoutQuote(items: CheckoutItem[], signal?: AbortSignal) {
  return api('/api/checkout/quote', { method: 'POST', body: { items }, signal, schema: checkoutQuoteSchema })
}

// hooks/useCheckoutQuote.ts
export function useCheckoutQuote(items: CheckoutItem[]) {
  return useQuery({
    queryKey: QUERY_KEYS.checkout.quote(items),
    queryFn: ({ signal }) => getCheckoutQuote(items, signal),
    enabled: items.length > 0,
  })
}
```

**`useQuery`, not `useMutation`**, even though it's a POST. The choice isn't about the HTTP method. It's about what
the request *does*:

- **`useQuery`**: *reads* data to show. It runs by itself, caches the answer, and fetches again when needed.
- **`useMutation`**: *changes* something, and only when you click (like "Continue to payment").

The quote only reads, so it's a query.

**The items are in the query key:**

```ts
quote: (items: { id: number; quantity: number }[]) => ['checkout', 'quote', items],
```

TanStack Query compares keys **by their content**, not by identity. A new array with the same items is the same key
(cached answer used); a different cart is a different key (new request). That's why the page can rebuild
`checkoutItems` on every render without causing a request each time.

**`enabled: items.length > 0`**: with an empty cart there's nothing to price, so don't ask (the server would answer
400 "Your cart is empty").

## 6. In `CheckoutView`

```tsx
export function CheckoutView({ items }: CheckoutViewProps) {
  const checkoutItems = items.map(({ id, quantity }) => ({ id, quantity }))
  const quote = useCheckoutQuote(checkoutItems)
  const checkout = useCreateCheckout()
  ...
  if (items.length === 0) {
    return ( /* Nothing to check out */ )
  }
```

**The hook comes before the early return.** React's rule: every render must call the same hooks in the same order.
If the hook sat after `if (items.length === 0) return …`, an empty cart would skip it and a full cart wouldn't. React
would mix up which state belongs to which hook. So all hooks go first, and `enabled` handles the empty case.

`checkoutItems` (only `id` and `quantity`) is also what "Continue to payment" sends now, so both requests send the
same thing.

The summary shows one of three states:

```tsx
<SummaryRow label="Items" value={String(count)} />
{quote.isPending && <Skeleton className="h-20 w-full" />}
{quote.isError && <p className="text-sm text-destructive">{getErrorMessage(quote.error)}</p>}
{quote.data && (
  <>
    <SummaryRow label="Subtotal" value={formatPrice(quote.data.subtotal)} />
    <SummaryRow
      label={quote.data.shipping.name}
      value={quote.data.shipping.price === 0 ? 'Free' : formatPrice(quote.data.shipping.price)}
    />
    <div className="flex justify-between text-base font-semibold">
      <span>Total</span>
      <span className="tabular-nums">{formatPrice(quote.data.total)}</span>
    </div>
  </>
)}
```

- **Loading**: a grey `Skeleton` where the numbers will be (the server waits 500 ms on purpose, so you'll see it).
- **Error**: the **server's own message**, e.g. `Only 99 of "Essence Mascara Lash Princess" left`.
- **Data**: the rows.

The item **count** still comes from the cart. That's fine: quantities are the shopper's own choice. Prices are what
the server must decide.

## 7. `SummaryRow` got its own file

The success page (`CheckoutResult`) had a small `SummaryRow` (label left, amount right). Now the checkout summary
needs it too. Our rule: a helper gets its own place once a **second** component uses it. So it moved to
`components/SummaryRow.tsx`, and both import it.

## 8. Try it

1. Open `/checkout` with a cheap item: for a moment a grey box, then Subtotal, **Standard shipping $4.99** and the Total.
2. Make the cart worth $300 or more: the row says **Free shipping** and **Free**.
3. In Admin, lower a product's stock below the cart's quantity. Wait 30 seconds, then come back to the checkout tab.
   TanStack Query asks again when the window gets focus, once the answer is older than `staleTime` (30 s in
   `src/lib/queryClient.ts`). The summary then shows the server's "Only N … left" message.
4. Stop `npm run server` and reload: "Can't reach the server…".
5. **Continue to payment**: Stripe's page shows the same total (if you keep the first shipping option).

## 9. Limits (for now)

- You can't pick the shipping yet. The quote shows the first option, and Stripe's page still offers Express (part 4).
- No promo code yet (part 5). If you type one on Stripe's page, it pays less than our total says.
- A quote is a promise only for this moment. The payment route runs `priceCart` again, so a price or stock change in
  between is still caught.

**Next, part 4:** choose Standard or Express on our page, and the quote updates.
