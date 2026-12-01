# LEARN 20, part 2: the address form

**This part:** the checkout page now has a form: **email**, **delivery address**, and a checkbox **"Billing address
is the same as delivery"**. Untick it, and a second address form appears for billing. **Continue to payment** now
checks the form first: if something is missing, red messages appear and you stay on the page.

**Not yet:** the address isn't sent anywhere. A correct form goes on to Stripe like before. Part 6 sends it.

Files: new `src/constants/checkout.ts`, new `src/features/shop/checkout/checkout.ts`, `api/checkoutSchema.ts`,
`components/CheckoutView.tsx`, new `__tests__/checkoutSchema.test.ts`, new `src/components/ui/select.tsx` and
`checkbox.tsx` (from shadcn). `components/CheckoutButton.tsx` was removed.

---

## 1. Billing vs delivery address

- **Delivery (shipping) address**: where the parcel goes.
- **Billing address**: the address the card belongs to (where the bank sends the card's statements).

Usually they're the same, so the box starts **ticked**. If you buy a present for someone else, they differ: untick it.

## 2. The three pieces of a form (same as the Admin product form, LEARN-07)

| Piece | File | Job |
|---|---|---|
| **Starting values** | `checkout/checkout.ts` | what's in the fields when the page opens (all empty, box ticked) |
| **Rules** | `api/checkoutSchema.ts` | what counts as "correct", and the message when it's not |
| **The form** | `components/CheckoutView.tsx` | draws the fields, and connects them to the values and rules |

TanStack Form holds the values while you type. Zod checks them against the rules.

## 3. Starting values

```ts
export const EMPTY_CHECKOUT_FORM: CheckoutFormValues = {
  email: '',
  shipping: EMPTY_ADDRESS,
  billingSameAsShipping: true,
  billing: EMPTY_ADDRESS,
}
```

The values are **nested**: `shipping` is an object with `name`, `line1`, `city`, … inside. Each field gets a name that
is its **path** in this object: `'email'`, `'shipping.city'`, `'billing.postalCode'`.

The billing fields exist **even while the box is ticked**. They're just not shown or checked. So if you untick, type,
tick and untick again, what you typed is still there.

## 4. The rules

One address's rules:

```ts
const addressFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter the full name'),
  line1: z.string().trim().min(1, 'Enter the street address'),
  line2: z.string().trim(),
  city: z.string().trim().min(1, 'Enter the city'),
  state: z.string().trim(),
  postalCode: z.string().trim().min(1, 'Enter the postcode'),
  country: z.enum(COUNTRY_CODES, 'Choose a country'),
})
```

- **`.trim()`** removes spaces at the start and end, so `"   "` counts as empty.
- **`.min(1, '…')`**: at least 1 character, otherwise show this message.
- `line2` and `state` have no `.min`: they're **optional** (not every address or country has them).
- **`z.enum(COUNTRY_CODES, …)`**: the value must be exactly one of `'US' | 'CA' | 'GB' | 'IN'`. The dropdown starts
  at `''`, which isn't in the list, so "Choose a country" shows until you pick one.

Email:

```ts
email: z.string().trim().pipe(z.email('Enter an email like name@example.com')),
```

**`.pipe`**: first trim the text, *then* hand the trimmed text to the email check.

### The checkbox picks the rules

```ts
// The checkbox picks the rules: ticked, the billing fields are still in the form but not checked (z.custom checks
// nothing); unticked, they must be filled in too.
export const checkoutFormSchema = z.discriminatedUnion('billingSameAsShipping', [
  z.object({ ...contactAndShipping, billingSameAsShipping: z.literal(true), billing: z.custom<AddressFormValues>() }),
  z.object({ ...contactAndShipping, billingSameAsShipping: z.literal(false), billing: addressFormSchema }),
])
```

Read it as: "there are **two sets of rules**; look at `billingSameAsShipping` to choose which one."

- **Box ticked (`true`)**: billing can be anything. **`z.custom<…>()`** checks nothing; it only tells TypeScript what
  shape the value has.
- **Box unticked (`false`)**: billing must pass the same address rules as delivery.

This is called a **discriminated union**: one field (the "discriminator", here the checkbox) decides which shape
applies.

**`...contactAndShipping`** (spread) copies `email` and `shipping` into both sets, so they're written only once.

**Gotcha we hit:** the first version left `billing` out of the "ticked" set. TypeScript refused: the form *always*
has billing values, so the rules must mention them in both cases. `z.custom` fixed it.

## 5. One field, step by step

```tsx
<form.Field name="email">
  {(field) => (
    <LabeledField name={field.name} label="Email" errors={field.state.meta.errors}>
      <Input
        id={field.name}
        type="email"
        autoComplete="email"
        value={field.state.value}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        aria-invalid={!field.state.meta.isValid}
      />
    </LabeledField>
  )}
</form.Field>
```

- **`form.Field name="email"`** connects this field to `values.email`.
- **`value` + `onChange`**: the input shows the form's value, and every key you press updates it (a "controlled
  input", LEARN-07).
- **`onBlur`**: tells the form you left the field.
- **`aria-invalid`**: red border, and screen readers say "invalid".
- **`LabeledField`** (our helper in `@/components/form`) draws the label, the field and the first error message.
- **`autoComplete="email"`**: tells the browser what this field is, so it can offer your saved email.

## 6. Drawing the address twice without writing it twice

Delivery and billing have the same 7 fields. Instead of 14 copies, the fields are listed once in
`src/constants/checkout.ts`:

```ts
export const ADDRESS_FIELDS = [
  { name: 'name', label: 'Full name', autoComplete: 'name', wide: true },
  { name: 'line1', label: 'Address', autoComplete: 'address-line1', wide: true },
  ...
] as const
```

and a small function inside `CheckoutView` draws them for either address:

```tsx
function addressFields(kind: 'shipping' | 'billing') {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {ADDRESS_FIELDS.map(({ name, label, autoComplete, wide }) => (
        <div key={name} className={cn(wide && 'sm:col-span-2')}>
          <form.Field name={`${kind}.${name}`}>
          ...
```

- **`` `${kind}.${name}` ``** builds the path: `'shipping.city'` or `'billing.city'`. TypeScript knows every possible
  result, so a typo would be an error.
- **`wide`**: name and address lines take the full row; city, state, postcode and country sit two per row. On a phone
  (`sm:` not reached) everything is one column.
- **`autoComplete={`${kind} ${autoComplete}`}`** gives the browser e.g. `"shipping address-line1"` or
  `"billing postal-code"`, so autofill puts the right address in the right form.

It's a function *inside* the component (not a separate component) because it needs `form`, and `form` lives here.

## 7. The country dropdown (shadcn `Select`)

```tsx
<Select value={field.state.value} onValueChange={field.handleChange}>
  <SelectTrigger id={field.name} className="w-full" onBlur={field.handleBlur} aria-invalid={...}>
    <SelectValue placeholder="Choose a country" />
  </SelectTrigger>
  <SelectContent>
    <SelectGroup>
      {COUNTRY_CODES.map((code) => (
        <SelectItem key={code} value={code}>
          {COUNTRY_NAMES[code]}
        </SelectItem>
      ))}
    </SelectGroup>
  </SelectContent>
</Select>
```

- A `Select` is built from pieces: the **trigger** (the box you click), the **value** (what it shows), the **content**
  (the list that opens) and the **items**.
- **`onValueChange`** gives the chosen value straight away, so it's `field.handleChange` itself (no `event.target`).
- The **value** saved is the code (`'GB'`), the **text** shown is the name ("United Kingdom").
- `SelectItem` must sit inside a `SelectGroup` (project shadcn rule).

The country list also exists on the server (`SHIPPING_COUNTRIES` in `server/constants.ts`). The server can't import
from `src/`, so the list is written twice, with a comment on each pointing to the other.

## 8. The checkbox (shadcn `Checkbox`)

```tsx
<Field orientation="horizontal">
  <Checkbox
    id={field.name}
    checked={field.state.value}
    onCheckedChange={(checked) => field.handleChange(checked === true)}
  />
  <FieldLabel htmlFor={field.name}>Billing address is the same as delivery</FieldLabel>
</Field>
```

- **`checked` / `onCheckedChange`** play the role of `value` / `onChange` for a checkbox.
- **`checked === true`**: shadcn's checkbox can also report `'indeterminate'` (a "half-ticked" state). We only want
  yes/no, so anything that isn't `true` becomes `false`.
- **`htmlFor`** links the label to the box: clicking the text ticks the box too.
- `orientation="horizontal"` puts box and text side by side.

## 9. Showing billing only when unticked: `form.Subscribe`

```tsx
<form.Subscribe selector={(state) => state.values.billingSameAsShipping}>
  {(sameAsShipping) =>
    !sameAsShipping && (
      <FieldSet>
        <FieldLegend>Billing address</FieldLegend>
        {addressFields('billing')}
      </FieldSet>
    )
  }
</form.Subscribe>
```

- TanStack Form doesn't re-draw the whole form on every key press (that would be slow). **`form.Subscribe`** says:
  "re-draw **this part** when **this value** changes."
- **`selector`** picks the value to watch, like a Redux selector (LEARN-15).
- **`!sameAsShipping && (…)`**: when the box is unticked, show the billing fields; otherwise show nothing.

## 10. Sections: `FieldSet` + `FieldLegend`

"Contact", "Delivery address" and "Billing address" are each a `FieldSet` with a `FieldLegend`. In HTML that's a
`<fieldset>` with a `<legend>`: screen readers then say "Delivery address, group" before reading its fields. That
matters here, because both addresses have a field called "City".

## 11. The button now submits the form

```tsx
<form noValidate className="grid …" onSubmit={(event) => { event.preventDefault(); void form.handleSubmit() }}>
  ...
  <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
```

- The **whole page** (both columns) is inside `<form>`, because the submit button sits in the summary card on the
  right, and a submit button only works **inside** its form.
- **`type="submit"`**: clicking it (or pressing Enter in a field) sends the form.
- **`noValidate`**: turns off the browser's own pop-up checks, so only our Zod messages show.
- **`form.handleSubmit()`** checks the rules. All correct → `onSubmit` runs. Something wrong → errors show and
  `onSubmit` does **not** run.
- **`revalidateLogic()`** (LEARN-07): no red messages while you type at first; after the first submit, each field is
  re-checked as you fix it.

```ts
// The address isn't sent yet (part 6 of LEARN-20): a valid form goes on to Stripe like before.
onSubmit: () =>
  checkout.mutate(
    items.map(({ id, quantity }) => ({ id, quantity })),
    { onError: (error) => toast.error(CHECKOUT_MESSAGES.failed(getErrorMessage(error))) },
  ),
```

The old `CheckoutButton` component did this on click. Its job moved here, so the file was removed.

## 12. Tests (`__tests__/checkoutSchema.test.ts`)

The billing rule is easy to break by accident, so it has tests:

```ts
it('ignores the empty billing fields while "same as delivery" is ticked', () => {
  expect(errorPaths({ ...filled, billingSameAsShipping: true })).toEqual([])
})

it('checks the billing address once "same as delivery" is unticked', () => {
  expect(errorPaths({ ...filled, billingSameAsShipping: false })).toContain('billing.city')
  expect(errorPaths({ ...filled, billingSameAsShipping: false, billing: home })).toEqual([])
})
```

`errorPaths` runs `safeParse` (check without throwing) and returns the path of each problem (`'billing.city'`), which
is exactly the field name the form shows the error under.

## 13. Try it

1. Go to `/checkout` and click **Continue to payment** with everything empty → red messages under email, name,
   address, city, postcode and country. Line 2 and state stay quiet (optional).
2. Fill them in one by one: each message disappears as you fix it.
3. Untick the box → the billing form appears. Submit → its fields are now required too. Tick again → they disappear
   and stop being checked.
4. Fill everything in correctly → Stripe's page opens (it still asks for the address itself; part 6 changes that).
5. Click in "Full name": your browser may offer a saved address (that's `autoComplete`).

## 14. Limits (for now)

- The form isn't sent anywhere yet (part 6).
- The postcode isn't checked against the country's format (a UK and a US postcode look very different).
- Leaving the page loses what you typed.

**Next, part 3:** the server calculator ("quote"): our page asks the server for the subtotal, shipping and total.
