import { useState } from 'react'
import { revalidateLogic, useForm, useStore } from '@tanstack/react-form'
import { CreditCard, Loader2, ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { LabeledField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ADDRESS_FIELDS, COUNTRY_CODES, COUNTRY_NAMES } from '@/constants/checkout'
import { CHECKOUT_MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/services/api'
import type { CheckoutItem } from '../api/checkoutApi'
import { checkoutFormSchema } from '../api/checkoutSchema'
import { EMPTY_CHECKOUT_FORM, formatShippingPrice } from '../checkout'
import { useCheckoutQuote } from '../hooks/useCheckoutQuote'
import { useCreateCheckout } from '../hooks/useCreateCheckout'
import { PromoCodeField } from './PromoCodeField'
import { SummaryRow } from './SummaryRow'

// What the page passes in from the cart: enough to show each line. The server still looks up the real prices.
type CheckoutLine = CheckoutItem & { title: string; price: number; thumbnail: string }

type CheckoutViewProps = Readonly<{ items: CheckoutLine[] }>

export function CheckoutView({ items }: CheckoutViewProps) {
  const checkoutItems = items.map(({ id, quantity }) => ({ id, quantity }))
  const checkout = useCreateCheckout()
  // The code the shopper applied ('' = none). Not a form field: it changes on Apply, not on every key.
  const [promoCode, setPromoCode] = useState('')
  // After success the browser still needs a moment to leave for Stripe; a second click would start a second payment.
  const isBusy = checkout.isPending || checkout.isSuccess

  const form = useForm({
    defaultValues: EMPTY_CHECKOUT_FORM,
    // Check everything on submit, then re-check each change while the shopper fixes it.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: checkoutFormSchema },
    // The address isn't sent yet (part 6 of LEARN-20). Only a code the server accepted is sent.
    onSubmit: ({ value }) =>
      checkout.mutate(
        { items: checkoutItems, shippingMethod: value.shippingMethod, promoCode: appliedCode ?? '' },
        { onError: (error) => toast.error(CHECKOUT_MESSAGES.failed(getErrorMessage(error))) },
      ),
  })

  // The quote needs the choice while the shopper is still filling in the form, not only on submit.
  const shippingMethod = useStore(form.store, (state) => state.values.shippingMethod)
  const quote = useCheckoutQuote({ items: checkoutItems, shippingMethod, promoCode })
  // Only from a fresh answer: while the next quote loads, the old one may still name a removed code.
  const appliedCode = quote.isPlaceholderData ? null : (quote.data?.promoCode ?? null)
  const promoError = quote.isPlaceholderData ? null : (quote.data?.promoError ?? null)

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <ShoppingCart className="size-10 text-primary" />
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Nothing to check out</h2>
          <p className="text-muted-foreground">Your cart is empty. Add something first, then come back here.</p>
        </div>
        <Button asChild>
          <Link to={ROUTES.home}>Browse products</Link>
        </Button>
      </div>
    )
  }

  const count = items.reduce((total, item) => total + item.quantity, 0)

  // Drawn twice: once for delivery, once for billing. "kind" is the first part of each field's name.
  function addressFields(kind: 'shipping' | 'billing') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {ADDRESS_FIELDS.map(({ name, label, autoComplete, wide }) => (
          <div key={name} className={cn(wide && 'sm:col-span-2')}>
            <form.Field name={`${kind}.${name}`}>
              {(field) => (
                <LabeledField name={field.name} label={label} errors={field.state.meta.errors}>
                  <Input
                    id={field.name}
                    autoComplete={`${kind} ${autoComplete}`}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={!field.state.meta.isValid}
                  />
                </LabeledField>
              )}
            </form.Field>
          </div>
        ))}

        <form.Field name={`${kind}.country`}>
          {(field) => (
            <LabeledField name={field.name} label="Country" errors={field.state.meta.errors}>
              <Select value={field.state.value} onValueChange={field.handleChange}>
                <SelectTrigger
                  id={field.name}
                  className="w-full"
                  onBlur={field.handleBlur}
                  aria-invalid={!field.state.meta.isValid}
                >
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
            </LabeledField>
          )}
        </form.Field>
      </div>
    )
  }

  return (
    <form
      noValidate
      className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardContent>
            <FieldGroup>
              <FieldSet>
                <FieldLegend>Contact</FieldLegend>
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
              </FieldSet>

              <FieldSet>
                <FieldLegend>Delivery address</FieldLegend>
                {addressFields('shipping')}
              </FieldSet>

              <form.Field name="billingSameAsShipping">
                {(field) => (
                  <Field orientation="horizontal">
                    <Checkbox
                      id={field.name}
                      checked={field.state.value}
                      onCheckedChange={(checked) => field.handleChange(checked === true)}
                    />
                    <FieldLabel htmlFor={field.name}>Billing address is the same as delivery</FieldLabel>
                  </Field>
                )}
              </form.Field>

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
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-lg font-semibold">Shipping method</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {quote.isPending && <Skeleton className="h-32 w-full" />}
            {quote.isError && <p className="text-sm text-destructive">{getErrorMessage(quote.error)}</p>}
            {quote.data && (
              <form.Field name="shippingMethod">
                {(field) => (
                  <RadioGroup
                    aria-label="Shipping method"
                    value={field.state.value}
                    onValueChange={(value) => {
                      // Radix gives a plain string; find it in the options to get the exact type back.
                      const option = quote.data.shippingOptions.find((item) => item.id === value)
                      if (option) field.handleChange(option.id)
                    }}
                  >
                    {quote.data.shippingOptions.map((option) => (
                      <FieldLabel key={option.id} htmlFor={`shipping-${option.id}`}>
                        <Field orientation="horizontal">
                          <RadioGroupItem value={option.id} id={`shipping-${option.id}`} />
                          <FieldContent>
                            <FieldTitle>{option.name}</FieldTitle>
                            <FieldDescription>
                              {option.days[0]}–{option.days[1]} business days
                            </FieldDescription>
                          </FieldContent>
                          <span className="font-medium tabular-nums">{formatShippingPrice(option.price)}</span>
                        </Field>
                      </FieldLabel>
                    ))}
                  </RadioGroup>
                )}
              </form.Field>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-lg font-semibold">Your items</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <img
                  src={item.thumbnail}
                  alt=""
                  className="size-14 shrink-0 rounded-lg bg-secondary object-contain p-1"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="line-clamp-1 font-medium">{item.title}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {item.quantity} × {formatPrice(item.price)}
                  </span>
                </div>
                <span className="font-semibold tabular-nums">{formatPrice(item.price * item.quantity)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-lg font-semibold">Order summary</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <SummaryRow label="Items" value={String(count)} />
          {quote.isPending && <Skeleton className="h-20 w-full" />}
          {quote.isError && <p className="text-sm text-destructive">{getErrorMessage(quote.error)}</p>}
          {quote.data && (
            // Faded while a new quote loads, so the old numbers don't look final.
            <div className={cn('flex flex-col gap-2', quote.isPlaceholderData && 'opacity-50')}>
              <SummaryRow label="Subtotal" value={formatPrice(quote.data.subtotal)} />
              {quote.data.discount > 0 && (
                <SummaryRow
                  label={`Discount (${quote.data.promoCode})`}
                  value={`-${formatPrice(quote.data.discount)}`}
                />
              )}
              <SummaryRow label={quote.data.shipping.name} value={formatShippingPrice(quote.data.shipping.price)} />
              <div className="flex justify-between text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(quote.data.total)}</span>
              </div>
            </div>
          )}
          {quote.data && (
            <PromoCodeField
              appliedCode={appliedCode}
              error={promoError}
              isChecking={quote.isFetching}
              onApply={setPromoCode}
              onRemove={() => setPromoCode('')}
            />
          )}
        </CardContent>
        <CardFooter className="flex-col gap-2">
          <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
            {isBusy ? (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            ) : (
              <CreditCard data-icon="inline-start" />
            )}
            Continue to payment
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link to={ROUTES.cart}>Back to cart</Link>
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
