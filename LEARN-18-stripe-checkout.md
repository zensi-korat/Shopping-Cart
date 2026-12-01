# LEARN 18: paying with Stripe Checkout

What changed: the cart has a **Checkout** button. It sends you to **Stripe's own payment page** (test mode, no real
money). After you pay, Stripe sends you back to `/checkout/success`, our server asks Stripe "was this really paid?",
and only then the cart is emptied. If you cancel on Stripe's page, you're back in the cart with nothing changed.

Files:

- Server: `server/index.ts` (two routes + the error handler), `server/constants.ts` (`CLIENT_URL`, `CURRENCY`),
  `package.json` (`--env-file-if-exists=.env`), `.env.example` (`STRIPE_SECRET_KEY`).
- New module `src/features/shop/checkout/`: `api/checkoutSchema.ts`, `api/checkoutApi.ts`,
  `hooks/useCreateCheckout.ts`, `hooks/useCheckoutSession.ts`, `components/CheckoutButton.tsx`,
  `components/CheckoutResult.tsx`.
- Wiring: `CartView.tsx` (new `checkout` prop), `CartPage.tsx`, new `pages/CheckoutSuccessPage.tsx`,
  `routes/AppRoutes.tsx`, `constants/routes.ts`, `constants/queryKeys.ts`, `constants/messages.ts`.

---

## 1. Setting it up (once)

1. In the Stripe Dashboard, make sure **Test mode** is on, then **Developers → API keys**. Copy the
   **Secret key**: it starts with `sk_test_`.
2. Put it in `.env` (not `.env.example`!):
   ```
   STRIPE_SECRET_KEY=sk_test_…
   ```
3. **Restart** `npm run server`. `--watch` restarts on code changes, but it does **not** read `.env` again.

Test card: `4242 4242 4242 4242`, any future date, any 3-digit CVC, any name and postcode.
Other test cards (declined, needs 3-D Secure…) are listed in Stripe's docs under "Testing".

## 2. What Stripe Checkout is

Stripe offers two main ways to take a payment:

| | **Checkout** (what we use) | **Elements** |
|---|---|---|
| Where the card form lives | on **stripe.com**, Stripe's page | inside **our** page, built from Stripe's pieces |
| What we build | a button and a success page | the whole form, its errors, 3-D Secure screens |
| Card numbers touch our app | never | only inside Stripe's iframes |

Checkout is the simplest and safest place to start: card numbers never reach our code at all.

**Test mode**: every Stripe account has two worlds, test and live, each with its own keys. With an `sk_test_` key
nothing is ever charged, and the payments show up in the Dashboard under test mode → Payments.

## 3. The whole trip, step by step

```
1  Cart page ──POST /api/checkout { items: [{ id, quantity }] }──▶ our server
2                                our server ──"create a Checkout Session"──▶ Stripe
3  Cart page ◀────────────────── { url: 'https://checkout.stripe.com/…' }
4  browser goes to that url, you pay on Stripe's page
5  Stripe sends the browser to /checkout/success?session_id=cs_test_…
6  Success page ──GET /api/checkout/sessions/cs_test_…──▶ our server ──▶ Stripe: "paid?"
7  Success page ◀── { status: 'paid', amountTotal: 42.5, email: '…' }  →  clearCart()
```

A **Checkout Session** is Stripe's record of "one shopper paying for these things". It has an id (`cs_test_…`),
the line items, a `url` for its payment page, and a `payment_status`.

## 4. Two keys, and why only one is used

Stripe gives you two keys:

- **Secret key** (`sk_test_…`): can do *everything* on your account (create payments, refund, read customers).
  It must **never** reach the browser. That's why it has no `VITE_` prefix: Vite only puts `VITE_` variables into the
  browser bundle (LEARN-10). The server reads it with `process.env.STRIPE_SECRET_KEY`.
- **Publishable key** (`pk_test_…`): safe in the browser, needed for Elements or Stripe.js.

We send the shopper to `session.url` with a normal page load, so **we don't need the publishable key at all**.

How the server gets the key: Node's `--env-file-if-exists=.env` flag (in the `server` script) reads `.env` into
`process.env` when the server starts. "if-exists" means no `.env` is fine too (the server still starts).

```ts
// new Stripe('') throws, so without a key the shop still runs and only the checkout routes answer with an error.
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null
```

Each checkout route starts with `if (!stripe) return res.status(500).json({ message: STRIPE_MISSING })`. After that
line TypeScript knows `stripe` isn't `null` (narrowing).

## 5. Never trust prices from the browser

The cart in Redux has prices. It would be easy to send them to the server. **Don't**: anyone can open DevTools,
change `price: 999` to `price: 0.01` and pay one cent. Everything in the browser is under the shopper's control.

So the browser sends **only ids and quantities**:

```ts
// CheckoutButton.tsx
checkout.mutate(
  items.map(({ id, quantity }) => ({ id, quantity })),
  ...
```

and the server looks up the real price in **its own** array:

```ts
// server/index.ts
for (const { id, quantity } of result.data.items) {
  const product = products.find((item) => item.id === id)
  if (!product) return res.status(404).json({ message: 'A product in your cart is no longer available' })
  if (quantity > product.stock) {
    return res.status(409).json({ message: `Only ${product.stock} of "${product.title}" left` })
  }
  lineItems.push({
    quantity,
    price_data: {
      currency: CURRENCY,
      unit_amount: Math.round(product.price * 100),
      product_data: { name: product.title, images: [product.thumbnail] },
    },
  })
}
```

> **Update (LEARN-20, part 3):** this loop now lives in a function, `priceCart`, shared by the payment and the new
> price quote. It `throw`s the 404 / 409 errors instead of `return res.status(…)`; the message is the same.

The same goes for stock: the cart's copy may be old (LEARN-17), so the server checks again. **409 Conflict**
means "your request is fine, but it clashes with the current state" (there aren't enough left).

`price_data` lets us describe the price right here. The other way is to create Products and Prices in the Stripe
Dashboard first and send their ids. Our products live in an array that resets on every restart, so describing them
each time is simpler.

## 6. Money in cents

Stripe counts in the **smallest unit** of the currency: cents for USD. `$19.99` is `unit_amount: 1999`.

Why `Math.round`? Computers store decimals in binary, and some can't be stored exactly:

```js
19.99 * 100 // 1998.9999999999998
Math.round(19.99 * 100) // 1999
```

Stripe would reject `1998.9999999999998` (it must be a whole number). On the way back we divide by 100:
`amountTotal: (session.amount_total ?? 0) / 100`. `amount_total` can be `null` in Stripe's types, hence the `?? 0`.

## 7. Creating the session

```ts
const session = await stripe.checkout.sessions.create({
  mode: 'payment',
  line_items: lineItems,
  // Stripe fills in {CHECKOUT_SESSION_ID} itself, so the success page knows which payment to check.
  success_url: `${CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
  cancel_url: `${CLIENT_URL}/cart`,
})
res.status(201).json({ url: session.url })
```

- `mode: 'payment'`: a one-time payment (the others are `subscription` and `setup`).
- `{CHECKOUT_SESSION_ID}` is **not** a JavaScript `${…}`: note there's no `$`. It's a placeholder that **Stripe**
  replaces with the real id when it sends the shopper back.
- `CLIENT_URL` is `http://localhost:5173`, our Vite app. Stripe needs a full address because it's another website.
- `async` route + `await`: Express 5 catches a rejected promise and passes it to our error handler, so a Stripe
  failure becomes a normal `{ message }` answer.

## 8. Stripe's error messages reach the user

Stripe's errors carry the HTTP status in `statusCode`, not `status`, so the error handler now reads both:

```ts
// Stripe's errors keep the HTTP code in `statusCode` (e.g. 404 "No such checkout.session").
app.use(
  (error: Error & { status?: number; statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
    res.status(error.status ?? error.statusCode ?? 500).json({ message: error.message })
  },
)
```

So a wrong session id shows Stripe's own text, something like "No such checkout.session: …", and a wrong key shows
Stripe's "Invalid API Key provided" message.

## 9. The client module

Same layout as every module (LEARN-10).

**Schemas** (`checkoutSchema.ts`): the server's answers, described with Zod. `z.url()` checks the reply really is
an address before we send the browser to it.

**Request functions** (`checkoutApi.ts`): `createCheckout(items)` (POST) and `getCheckoutSession(id)` (GET), both
through our `api()` client, so errors become `ApiError`s with the server's message (LEARN-08).

**The mutation** (`useCreateCheckout.ts`):

```ts
export function useCreateCheckout() {
  return useMutation({
    mutationFn: createCheckout,
    // Stripe's payment page is another website, so a full page load, not React Router's navigate().
    onSuccess: ({ url }) => window.location.assign(url),
  })
}
```

- `navigate()` (React Router) only moves between **our** pages without reloading. Stripe is another site, so we
  need the browser's own navigation: `window.location.assign(url)`.
- There's no `onSettled` invalidation: creating a session changes none of our cached queries.

**The button** (`CheckoutButton.tsx`):

```ts
const isBusy = checkout.isPending || checkout.isSuccess
```

Gotcha: once the request succeeds, `isPending` turns `false`, but the browser needs a moment to load Stripe's page.
Without `isSuccess`, the button would come back to life and a second click would create a second session.

## 10. The success page: check, don't believe

Anyone can type `/checkout/success?session_id=whatever` into the address bar. So **arriving on the page proves
nothing**. The page asks our server, and the server asks Stripe:

```ts
app.get('/api/checkout/sessions/:id', async (req, res) => {
  ...
  const session = await stripe.checkout.sessions.retrieve(req.params.id)
  res.json({
    status: session.payment_status,
    amountTotal: (session.amount_total ?? 0) / 100,
    email: session.customer_details?.email ?? null,
  })
})
```

The server answers with only three fields, not Stripe's whole session object (which has lots of internal data).

On the client:

```ts
// useCheckoutSession.ts
export function useCheckoutSession(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.checkout.session(id),
    queryFn: ({ signal }) => getCheckoutSession(id, signal),
    enabled: id !== '',
  })
}
```

`enabled: false` means "don't run this query". Without a `session_id` in the URL there's nothing to ask about.
Hooks can't sit inside an `if`, so `enabled` is how you skip one.

```ts
// CheckoutSuccessPage.tsx
const sessionId = searchParams.get('session_id') ?? ''
// Same query key as CheckoutResult, so it's one request to the server.
const isPaid = useCheckoutSession(sessionId).data?.status === 'paid'

// The cart is emptied only after Stripe confirms, not just because this URL was opened.
useEffect(() => {
  if (isPaid) dispatch(clearCart())
}, [isPaid, dispatch])
```

- `useSearchParams()` reads the `?session_id=…` part of the URL (route params like `:id` use `useParams`).
- Both the page and `CheckoutResult` call `useCheckoutSession(sessionId)`. Same key, so TanStack Query sends **one**
  request and gives both the same cached answer.
- Why `useEffect` and not `dispatch` straight in the body? Rendering must not change anything outside the
  component (React may render more than once). An effect runs **after** the render is shown.
- Running `clearCart()` twice (StrictMode in development, or a page refresh) is harmless: an empty cart stays empty.

`CheckoutResult` shows: no `session_id` → a short explanation; loading → skeleton; error → the server's (Stripe's)
message + Retry; `paid` → total and email; anything else → "not confirmed, your cart is still saved".

## 11. The page joins the modules again

> **Update (LEARN-20, part 1):** the pay button has moved to our own `/checkout` page, and the cart's `checkout` slot
> was removed. The idea below (a render prop so the page can join two modules) is still worth knowing.

The cart module may not import the checkout module (module rule, LEARN-10). So, like `actions` on the product page
(LEARN-16), `CartView` takes a **render prop**:

```tsx
// CartView.tsx
type CartViewProps = Readonly<{
  // The pay button (the page passes the checkout module's button).
  checkout: (items: CartItem[]) => ReactNode
}>
...
<CardFooter className="flex-col gap-2">
  {checkout(items)}
```

```tsx
// CartPage.tsx
<CartView checkout={(items) => <CheckoutButton items={items} />} />
```

The success page imports from both modules (`clearCart` from cart, the hook and `CheckoutResult` from checkout).
Pages are allowed to do that: they're where modules meet.

## 12. Gotchas

- **Changed `.env`? Restart `npm run server`.** `--watch` doesn't watch `.env`.
- **The key goes in `.env`, never in `.env.example`** (that file is committed) and never in a `VITE_` variable.
- **`19.99 * 100` isn't `1999`**: always `Math.round` when turning dollars into cents.
- **`{CHECKOUT_SESSION_ID}` has no `$`**: it's Stripe's placeholder, not a template string.
- **Stripe's back arrow** on the payment page uses `cancel_url`: you land on `/cart`, nothing is charged.
- **`CLIENT_URL` is fixed to port 5173.** If Vite picks another port (5173 busy), Stripe sends you to the wrong place.

## 13. Limits (what this version doesn't do)

- **Closing the tab right after paying**: the payment is done, but our success page never opens, so our server never
  hears about the sale, and the cart isn't emptied. A **webhook** would make Stripe tell *our server*
  directly. The cart lives in the shopper's `localStorage`, though, which no server can reach: emptying it stays
  the success page's job.
- **Stock isn't lowered** after a sale, and **no order is saved**. Both belong in a webhook too.
- **Two shoppers, one last item**: both pass the stock check and both can pay. Real shops reserve stock or check
  again in the webhook.
- The server only has test keys and `localhost` URLs. Going live needs `sk_live_`, a real domain, and the webhook.

These are the natural next step: webhook + orders (needs the Stripe CLI to forward webhooks to `localhost`).
