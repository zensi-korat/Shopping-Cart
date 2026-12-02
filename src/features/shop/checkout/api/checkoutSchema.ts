import { z } from 'zod'
import { COUNTRY_CODES, SHIPPING_METHODS } from '@/constants/checkout'
import type { AddressFormValues } from '../checkout'

export const checkoutResponseSchema = z.object({
  url: z.url(),
})

// Stripe leaves out the parts a country doesn't use (no state in the UK), so most are nullable.
const shippingAddressSchema = z.object({
  name: z.string().nullable(),
  line1: z.string().nullable(),
  line2: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postalCode: z.string().nullable(),
  country: z.string().nullable(),
})

// status is Stripe's payment_status: 'paid', 'unpaid' or 'no_payment_required'. Amounts are in dollars.
export const checkoutSessionSchema = z.object({
  status: z.string(),
  subtotal: z.number(),
  discount: z.number(),
  shipping: z.number(),
  shippingMethod: z.string().nullable(),
  amountTotal: z.number(),
  email: z.string().nullable(),
  shippingAddress: shippingAddressSchema.nullable(),
})

// The server's price for the order, from its own prices. Amounts are in dollars.
// days = the delivery estimate in business days, [from, to].
export const checkoutQuoteSchema = z.object({
  subtotal: z.number(),
  shippingOptions: z.array(
    z.object({
      id: z.enum(SHIPPING_METHODS),
      name: z.string(),
      price: z.number(),
      days: z.tuple([z.number(), z.number()]),
    }),
  ),
  shipping: z.object({ id: z.enum(SHIPPING_METHODS), name: z.string(), price: z.number() }),
  discount: z.number(),
  // The code as Stripe spells it, only when it worked. promoError says why it didn't.
  promoCode: z.string().nullable(),
  promoError: z.string().nullable(),
  total: z.number(),
})

export type CheckoutSession = z.infer<typeof checkoutSessionSchema>

// The checkout form. The server checks everything again.
const addressFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter the full name'),
  line1: z.string().trim().min(1, 'Enter the street address'),
  line2: z.string().trim(),
  city: z.string().trim().min(1, 'Enter the city'),
  state: z.string().trim(),
  postalCode: z.string().trim().min(1, 'Enter the postcode'),
  country: z.enum(COUNTRY_CODES, 'Choose a country'),
})

const contactAndShipping = {
  email: z.string().trim().pipe(z.email('Enter an email like name@example.com')),
  shipping: addressFormSchema,
  shippingMethod: z.enum(SHIPPING_METHODS),
}

// The checkbox picks the rules: ticked, the billing fields are still in the form but not checked (z.custom checks
// nothing); unticked, they must be filled in too.
export const checkoutFormSchema = z.discriminatedUnion('billingSameAsShipping', [
  z.object({ ...contactAndShipping, billingSameAsShipping: z.literal(true), billing: z.custom<AddressFormValues>() }),
  z.object({ ...contactAndShipping, billingSameAsShipping: z.literal(false), billing: addressFormSchema }),
])
