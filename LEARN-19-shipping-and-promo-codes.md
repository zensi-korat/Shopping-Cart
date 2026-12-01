# LEARN 19: shipping address, shipping options, promo codes

What changed: Stripe's payment page now asks for a **delivery address**, offers **Standard** ($4.99, 5–7 business
days) or **Express** ($14.99, 1–2 business days) shipping, and has an **"Add promotion code"** field. From **$300**,
Standard becomes **Free shipping**. The success page shows the full breakdown: items, discount, shipping, total paid,
and where it ships to.

Files: `server/constants.ts` (countries, limit, options), `server/index.ts` (`toDollars`, `shippingRate`, the two
checkout routes), `src/features/shop/checkout/api/checkoutSchema.ts`, `components/CheckoutResult.tsx`.

---

## 1. Why Stripe does this, not our app

All three are **options on the Checkout Session** we already create. Stripe draws the address form (with the right
fields per country), the shipping choice and the promo field, checks the code, and adds everything up. We write no
form for them. That's the big win of hosted Checkout (LEARN-18).

The price for that: the shopper makes these choices **on Stripe's page**, so our cart page can't know the final total.
Only Stripe knows it, which is why the success page asks Stripe for the numbers.

## 2. The settings (`server/constants.ts`)

```ts
// Countries the shopper can pick for the delivery address on Stripe's page (ISO country codes).
export const SHIPPING_COUNTRIES = ['US', 'CA', 'GB', 'IN'] as const
// From this cart total in dollars (counted before promo codes), Standard shipping is free.
export const FREE_SHIPPING_FROM = 300
// Prices in cents, like Stripe; delivery times in business days.
export const SHIPPING = {
  standard: { name: 'Standard shipping', price: 499, days: [5, 7] },
  free: { name: 'Free shipping', price: 0, days: [5, 7] },
  express: { name: 'Express shipping', price: 1499, days: [1, 2] },
} as const
```

- **ISO country codes**: two letters, `GB` (not `UK`) for the United Kingdom.
- **Cents again**: `499` is $4.99, the same unit as `unit_amount` (LEARN-18, section 6).
- **`as const`** makes TypeScript keep the exact values (`'US'`, `499`) and makes the arrays read-only.

## 3. The address: `shipping_address_collection`

```ts
shipping_address_collection: { allowed_countries: [...SHIPPING_COUNTRIES] },
```

Stripe shows an address form and only lets the shopper pick these countries. **Why `[...]`?** `as const` made our
array read-only, but Stripe's type expects a normal array. `[...SHIPPING_COUNTRIES]` makes a plain copy.

## 4. Shipping options: `shipping_options` + `shipping_rate_data`

```ts
// Our shipping entry in the shape Stripe wants. Described here (like price_data), so nothing is set up in the Dashboard.
function shippingRate({ name, price, days }: (typeof SHIPPING)[keyof typeof SHIPPING]) {
  return {
    shipping_rate_data: {
      type: 'fixed_amount',
      display_name: name,
      fixed_amount: { amount: price, currency: CURRENCY },
      delivery_estimate: {
        minimum: { unit: 'business_day', value: days[0] },
        maximum: { unit: 'business_day', value: days[1] },
      },
    },
  } satisfies Stripe.Checkout.SessionCreateParams.ShippingOption
}
```

- **`shipping_rate_data`** describes the rate right here, like `price_data` for products. The other way is to create
  "Shipping rates" in the Dashboard and send their ids (`shipping_rate: 'shr_…'`).
- **`(typeof SHIPPING)[keyof typeof SHIPPING]`** reads as "the type of any one value in `SHIPPING`":
  `keyof` gives `'standard' | 'free' | 'express'`, and indexing with it gives the entries' type.
- **`satisfies`** checks the object against Stripe's type, but keeps the exact values. A plain object would let
  TypeScript widen `'fixed_amount'` to just `string`, and Stripe's type wants exactly `'fixed_amount'`.

A session allows **up to 5** shipping options. **The first one is selected** on Stripe's page.

> **Update (LEARN-20, part 4):** the shopper now chooses on **our** page, so the session gets only that one option:
> `shipping_options: [shippingRate(shippingOptions(subtotal)[result.data.shippingMethod])]`.

## 5. Free shipping from $300

```ts
let subtotal = 0
for (const { id, quantity } of result.data.items) {
  ...
  subtotal += product.price * quantity
  ...
}
...
shipping_options: [
  shippingRate(subtotal >= FREE_SHIPPING_FROM ? SHIPPING.free : SHIPPING.standard),
  shippingRate(SHIPPING.express),
],
```

> **Update (LEARN-20, part 3):** the loop moved into `priceCart`, which now adds up the subtotal **in cents**, and
> the rule moved into `shippingOptions(subtotal)` (`subtotal >= FREE_SHIPPING_FROM * 100`). Same result.

- The subtotal is added up **on the server, from our prices**, in the loop that already checks each item. Never
  from a total the browser sends (LEARN-18, section 5).
- Free shipping **replaces** Standard. Express stays paid: a fast delivery still costs extra.

**Gotcha: the limit is checked before any promo code.** The options are fixed when the session is created; the
shopper types the code later, on Stripe's page. So a $320 cart with 10% off ($288) still ships free. Most shops
accept this. Making it exact would need Stripe's newer "dynamic shipping" feature (the page calls our server back
when the total changes), which is much more work.

## 6. Promo codes: `allow_promotion_codes`

```ts
allow_promotion_codes: true,
```

That's all the code. Stripe shows the field, checks the code, and takes the discount off. Two words to know:

- **Coupon**: the discount itself (10% off, or $5 off). Shoppers never see it.
- **Promotion code**: the word shoppers type (`WELCOME10`), pointing to a coupon. One coupon can have many codes,
  each with its own limits (first order only, max uses, expiry date…).

Create one once in the Stripe Dashboard (**test mode**): **Product catalogue → Coupons → Create coupon** (e.g.
10% off, "Once"), then on the coupon **Add promotion code**, e.g. `WELCOME10`. Codes live in your Stripe account,
not in our code, so you can add or switch one off without touching the app.

## 7. Reading it back: `expand`, `total_details`, the address

```ts
// expand: the session only has the shipping rate's id; this puts the whole rate (with its name) in the answer.
const session = await stripe.checkout.sessions.retrieve(req.params.id, { expand: ['shipping_cost.shipping_rate'] })
const rate = session.shipping_cost?.shipping_rate
const shipping = session.collected_information?.shipping_details

res.json({
  status: session.payment_status,
  subtotal: toDollars(session.amount_subtotal),
  discount: toDollars(session.total_details?.amount_discount),
  shipping: toDollars(session.total_details?.amount_shipping),
  shippingMethod: typeof rate === 'object' && rate ? rate.display_name : null,
  amountTotal: toDollars(session.amount_total),
  ...
```

- **`expand`**: Stripe objects point to each other by id (`shipping_rate: 'shr_…'`). `expand` asks Stripe to put
  the whole linked object in the answer instead, so we get its `display_name` without a second request. That's why
  the code checks `typeof rate === 'object'`: in the types, it can be an id (string) **or** the object.
- **`amount_subtotal`**: items only. **`total_details`**: the discount, shipping and tax amounts.
  **`amount_total`**: what was actually charged (items − discount + shipping).
- **`collected_information.shipping_details`**: the name and address typed on Stripe's page. Parts a country doesn't
  use (no state in the UK) are `null`, so the client schema makes them all nullable.
- **`toDollars`**: Stripe sends cents, and some amounts can be `null`. Four fields need it, so it became a helper:

```ts
// Stripe sends amounts in cents, and some may be null (e.g. no shipping chosen).
function toDollars(cents: number | null | undefined) {
  return (cents ?? 0) / 100
}
```

## 8. The success page

`checkoutSessionSchema` describes the new fields. `CheckoutResult` shows them with a small `SummaryRow` (label on the
left, amount on the right, like the cart's order summary):

```tsx
<SummaryRow label="Items" value={formatPrice(session.subtotal)} />
{session.discount > 0 && <SummaryRow label="Discount" value={`−${formatPrice(session.discount)}`} />}
<SummaryRow
  label={session.shippingMethod ?? 'Shipping'}
  value={session.shipping === 0 ? 'Free' : formatPrice(session.shipping)}
/>
```

The address leaves out empty parts:

```ts
// Empty parts are left out, so a UK address doesn't get a stray comma for the missing state.
const lines = [
  address.name,
  address.line1,
  address.line2,
  [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
  address.country,
].filter(Boolean)
```

`filter(Boolean)` keeps only "truthy" values, so it drops `null` and `''`. It's rendered in an `<address>` element,
which tells screen readers it's contact information. `not-italic` undoes the browser's default italic for it.

## 9. Trying it

1. Make the `WELCOME10` code in the Dashboard (section 6).
2. A cart **under $300** → Checkout. Stripe's page shows the address form (only the 4 countries), "Standard shipping
   $4.99" selected, and "Express shipping $14.99". Switch to Express: the total changes.
3. Type `WELCOME10`: 10% comes off the items.
4. Pay with `4242 4242 4242 4242`. The success page shows Items, Discount, Express shipping, Total paid, Ships to.
5. A cart **over $300**: the first option is "Free shipping", and the success page says "Free".
6. The Stripe Dashboard (test mode → Payments) shows the same total.

## 10. Limits

- The cart page still shows only the items' total. Shipping and discounts appear on Stripe's page.
- One price per option for every country (real shops charge more abroad).
- Free shipping is checked before the promo code (section 5).
- No tax (`automatic_tax` + Stripe Tax would add it).
- The address is shown once, then forgotten: no orders are saved until the webhook step.
