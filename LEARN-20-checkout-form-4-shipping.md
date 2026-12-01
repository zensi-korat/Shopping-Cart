# LEARN 20, part 4: choosing the shipping on our page

**This part:** `/checkout` has a **Shipping method** card with two choices, Standard (or Free from $300) and Express.
Clicking one updates the Order summary straight away. Stripe's page then shows **only** that choice, so it charges
exactly what our summary said.

Files: `server/constants.ts` (`SHIPPING_METHODS`), `server/index.ts` (`shippingOptions`, both checkout routes),
`src/constants/checkout.ts`, `src/constants/queryKeys.ts`, new `src/components/ui/radio-group.tsx`,
`src/features/shop/checkout/checkout.ts`, `api/checkoutSchema.ts`, `api/checkoutApi.ts`,
`hooks/useCheckoutQuote.ts`, `components/CheckoutView.tsx`, `components/CheckoutResult.tsx`,
`__tests__/checkoutSchema.test.ts`.

---

## 1. The flow

```
shopper clicks "Express"
   → the form's shippingMethod becomes 'express'
   → the quote's key changes  → POST /api/checkout/quote { items, shippingMethod: 'express' }
   → the summary shows Express shipping $14.99 and the new total

"Continue to payment"
   → POST /api/checkout { items, shippingMethod: 'express' }
   → the Stripe session gets only "Express shipping $14.99"
```

The browser sends only **the name of the choice** (`'express'`), never a price. The server looks the price up itself,
like it does for products (LEARN-18).

## 2. Stable ids: `standard` and `express`

```ts
// server/constants.ts
// What the shopper can choose. Above FREE_SHIPPING_FROM, 'standard' costs nothing (SHIPPING.free).
export const SHIPPING_METHODS = ['standard', 'express'] as const
```

Why not three ids (`standard`, `free`, `express`)? Imagine you pick Standard with $290 in the cart, then go back and add
$20 more. If "free" were a different id, your choice "standard" would no longer exist. With two ids, **`standard`
just becomes free**, and your choice stays valid. The shopper picks a *speed*; the server decides the *price*.

The client has the same list in `src/constants/checkout.ts`, with a comment that it must match the server (like the
countries in part 2).

## 3. The server: a lookup object

```ts
// satisfies: TypeScript complains if a method in SHIPPING_METHODS has no option here.
function shippingOptions(subtotal: number) {
  return {
    standard: subtotal >= FREE_SHIPPING_FROM * 100 ? SHIPPING.free : SHIPPING.standard,
    express: SHIPPING.express,
  } satisfies Record<(typeof SHIPPING_METHODS)[number], unknown>
}
```

In part 3 this returned an **array**, and the quote took item `[0]`. Now we need "the option called `express`", so
it returns an **object** keyed by id. Getting the chosen one is just `shippingOptions(subtotal)[method]`: no search.

- **`Record<K, V>`** means "an object with exactly the keys `K`, each holding a `V`". Here `K` is
  `'standard' | 'express'`, and `V` is `unknown` (any value; we only care about the keys).
- **`satisfies`** (LEARN-19) checks that shape but keeps the exact types. If you added `'overnight'` to
  `SHIPPING_METHODS` and forgot it here, TypeScript would show an error right away.

The input schema accepts the choice, and uses Standard when none is sent:

```ts
shippingMethod: z.enum(SHIPPING_METHODS).default('standard'),
```

**`.default()`**: when the field is missing, Zod fills it in. When it's there, it must be one of the two
(`"rocket"` → 400 `Invalid option: expected one of "standard"|"express"`).

## 4. The quote now lists the options

```ts
const options = shippingOptions(subtotal)
const method = result.data.shippingMethod
res.json({
  subtotal: toDollars(subtotal),
  shippingOptions: SHIPPING_METHODS.map((id) => ({
    id,
    name: options[id].name,
    price: toDollars(options[id].price),
    days: options[id].days,
  })),
  shipping: { id: method, name: options[method].name, price: toDollars(options[method].price) },
  total: toDollars(subtotal + options[method].price),
})
```

Real answer for one $9.99 item with Express:

```json
{
  "subtotal": 9.99,
  "shippingOptions": [
    { "id": "standard", "name": "Standard shipping", "price": 4.99, "days": [5, 7] },
    { "id": "express", "name": "Express shipping", "price": 14.99, "days": [1, 2] }
  ],
  "shipping": { "id": "express", "name": "Express shipping", "price": 14.99 },
  "total": 24.98
}
```

With $399.60 in the cart, the first option is `{ "id": "standard", "name": "Free shipping", "price": 0, … }`.

**The names, prices and days come from the server.** The page doesn't know them, so changing a price in
`server/constants.ts` changes the page too.

## 5. Stripe gets only the chosen option

```ts
// Only the shopper's choice, so Stripe's page charges what our summary showed.
shipping_options: [shippingRate(shippingOptions(subtotal)[result.data.shippingMethod])],
```

Before, Stripe offered both and the shopper could switch there. Now there's a single option, so Stripe's page just
shows it. One place to choose means no surprises.

## 6. The client: one type for "the order"

```ts
// api/checkoutApi.ts
// What the quote and the payment both send.
export type CheckoutOrder = { items: CheckoutItem[]; shippingMethod: (typeof SHIPPING_METHODS)[number] }
```

`(typeof SHIPPING_METHODS)[number]` reads as "any one item of the list", here `'standard' | 'express'`. Both
`createCheckout(order)` and `getCheckoutQuote(order, signal)` take it and send it as the body.

The response schema describes the new fields:

```ts
shippingOptions: z.array(
  z.object({
    id: z.enum(SHIPPING_METHODS),
    name: z.string(),
    price: z.number(),
    days: z.tuple([z.number(), z.number()]),
  }),
),
```

**`z.tuple([a, b])`**: an array with **exactly** two items, each with its own type. `[5, 7]` passes, `[5]` doesn't.

## 7. The choice is a form field

```ts
// checkout.ts
shippingMethod: (typeof SHIPPING_METHODS)[number]   // in CheckoutFormValues
shippingMethod: 'standard',                         // in EMPTY_CHECKOUT_FORM
// checkoutSchema.ts
shippingMethod: z.enum(SHIPPING_METHODS),           // in the form rules
```

So it's checked with the rest of the form and comes out in `onSubmit({ value })`:

```ts
onSubmit: ({ value }) =>
  checkout.mutate(
    { items: checkoutItems, shippingMethod: value.shippingMethod },
    { onError: … },
  ),
```

## 8. Reading a form value while typing: `useStore`

The quote must update **as soon as** you click an option, not only on submit. But `form.Subscribe` (part 2) only
works **inside the JSX**, and the hook needs the value **at the top** of the component. TanStack Form's answer:

```ts
// The quote needs the choice while the shopper is still filling in the form, not only on submit.
const shippingMethod = useStore(form.store, (state) => state.values.shippingMethod)
const quote = useCheckoutQuote({ items: checkoutItems, shippingMethod })
```

- **`form.store`**: where TanStack Form keeps all its state.
- **`useStore(store, selector)`**: reads one piece and re-renders the component **only when that piece changes**
  (the same idea as `useAppSelector` in Redux). Typing your name doesn't re-render for this; picking Express does.

The hook is called after `useForm` (it needs `form`) but still **before the early return** (part 3, section 6).

## 9. The order in the query key + `keepPreviousData`

```ts
quote: (order) => ['checkout', 'quote', order],
```

Switching to Express changes the key, so TanStack Query fetches a new quote. Switching back to Standard reuses the
cached one (for 30 s, our `staleTime`), so it's instant.

A new key normally means "no data yet", and the summary would flash the skeleton on every click. To avoid that:

```ts
// Keep showing the old numbers while the new quote loads, instead of a skeleton on every change.
placeholderData: keepPreviousData,
```

While the new answer loads, `quote.data` is still the **old** answer, and `quote.isPlaceholderData` is `true`. The
summary fades them so they don't look final:

```tsx
<div className={cn('flex flex-col gap-2', quote.isPlaceholderData && 'opacity-50')}>
```

## 10. The `RadioGroup` as choice cards

`npx shadcn add radio-group` added `src/components/ui/radio-group.tsx` (built on Radix). A radio group = pick
**exactly one** of a few options.

```tsx
<RadioGroup aria-label="Shipping method" value={field.state.value} onValueChange={…}>
  {quote.data.shippingOptions.map((option) => (
    <FieldLabel key={option.id} htmlFor={`shipping-${option.id}`}>
      <Field orientation="horizontal">
        <RadioGroupItem value={option.id} id={`shipping-${option.id}`} />
        <FieldContent>
          <FieldTitle>{option.name}</FieldTitle>
          <FieldDescription>{option.days[0]}–{option.days[1]} business days</FieldDescription>
        </FieldContent>
        <span className="font-medium tabular-nums">{formatShippingPrice(option.price)}</span>
      </Field>
    </FieldLabel>
  ))}
</RadioGroup>
```

- **`FieldLabel` around a `Field`** is shadcn's "choice card": the whole box is the label, so clicking **anywhere**
  on it picks the option. It gets a border, a hover colour and a tint when checked, all from `field.tsx`.
- **`htmlFor` + `id`** link the label to its radio, which also lets screen readers read the name with the radio.
- **`aria-label`** names the whole group ("Shipping method"), since it has no visible `<legend>`.
- The options come from the quote, so the card shows a skeleton until the first quote arrives.

**Narrowing without `as`:** Radix's `onValueChange` gives a plain `string`, but our field wants
`'standard' | 'express'`. Instead of forcing it (`value as …`, which TypeScript would believe blindly), we look the
value up:

```ts
// Radix gives a plain string; find it in the options to get the exact type back.
const option = quote.data.shippingOptions.find((item) => item.id === value)
if (option) field.handleChange(option.id)
```

`option.id` has the exact type, so no `as` is needed.

## 11. `formatShippingPrice`: a helper with its third user

"Free" for $0, otherwise the price. The summary, the radio cards and the success page all need it, so it became a
small function in `checkout.ts`:

```ts
// A shipping price in dollars, or "Free" for 0.
export function formatShippingPrice(price: number) {
  return price === 0 ? 'Free' : formatPrice(price)
}
```

It's a pure function, so it got a test, plus one for the form rule (`'rocket'` is rejected):

```ts
expect(formatShippingPrice(0)).toBe('Free')
expect(formatShippingPrice(4.99)).toBe('$4.99')
```

## 12. Try it

1. A cheap cart → `/checkout`: the card shows **Standard shipping $4.99** (selected) and **Express shipping $14.99**.
2. Click Express: the summary fades for a moment, then shows Express and a total $10 higher.
3. Click Standard again: instant (cached).
4. A cart of $300+: the first card says **Free shipping / Free**.
5. Fill in the form, pick Express, **Continue to payment**: Stripe's page shows only "Express shipping", and its
   total matches ours.

## 13. Limits (for now)

- A promo code typed on Stripe's page still lowers the price after our summary (part 5 brings it to our page).
- One price per option for every country.
- Stripe's page still asks for the address again (part 6).

**Next, part 5:** the promo code field on our page.
