import type { SHIPPING_METHODS } from '@/constants/checkout'
import { api } from '@/services/api'
import { checkoutQuoteSchema, checkoutResponseSchema, checkoutSessionSchema } from './checkoutSchema'

// Only ids and quantities: the server looks up the prices itself.
export type CheckoutItem = { id: number; quantity: number }

// What the quote and the payment both send. promoCode '' = no code.
export type CheckoutOrder = {
  items: CheckoutItem[]
  shippingMethod: (typeof SHIPPING_METHODS)[number]
  promoCode: string
}

export function createCheckout(order: CheckoutOrder) {
  return api('/api/checkout', { method: 'POST', body: order, schema: checkoutResponseSchema })
}

// A POST because the cart goes in the body, but it only reads: nothing changes on the server.
export function getCheckoutQuote(order: CheckoutOrder, signal?: AbortSignal) {
  return api('/api/checkout/quote', { method: 'POST', body: order, signal, schema: checkoutQuoteSchema })
}

export function getCheckoutSession(id: string, signal?: AbortSignal) {
  return api(`/api/checkout/sessions/${id}`, { signal, schema: checkoutSessionSchema })
}
