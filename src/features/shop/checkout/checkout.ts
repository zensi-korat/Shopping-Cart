import type { SHIPPING_METHODS } from '@/constants/checkout'
import { formatPrice } from '@/lib/format'

// The form's own shape: country is '' until one is chosen, so it's a plain string here.
export type AddressFormValues = {
  name: string
  line1: string
  line2: string
  city: string
  state: string
  postalCode: string
  country: string
}

export type CheckoutFormValues = {
  email: string
  shipping: AddressFormValues
  shippingMethod: (typeof SHIPPING_METHODS)[number]
  billingSameAsShipping: boolean
  billing: AddressFormValues
}

const EMPTY_ADDRESS: AddressFormValues = {
  name: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
}

export const EMPTY_CHECKOUT_FORM: CheckoutFormValues = {
  email: '',
  shipping: EMPTY_ADDRESS,
  shippingMethod: 'standard',
  billingSameAsShipping: true,
  billing: EMPTY_ADDRESS,
}

// A shipping price in dollars, or "Free" for 0.
export function formatShippingPrice(price: number) {
  return price === 0 ? 'Free' : formatPrice(price)
}
