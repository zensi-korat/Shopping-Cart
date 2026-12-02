// The Vite proxy (vite.config.ts) forwards /api to this port.
export const PORT = 3001
// The API docs page (Swagger UI).
export const DOCS_PATH = '/api/docs'
// Where Stripe sends the shopper back after paying or cancelling (the Vite dev server).
export const CLIENT_URL = 'http://localhost:5173'
// DummyJSON prices are in US dollars.
export const CURRENCY = 'usd'
// Countries the shopper can pick for the delivery address on Stripe's page (ISO country codes).
export const SHIPPING_COUNTRIES = ['US', 'CA', 'GB', 'IN'] as const
// From this cart total in dollars (counted after the promo code's discount), Standard shipping is free.
export const FREE_SHIPPING_FROM = 300
// What the shopper can choose. Above FREE_SHIPPING_FROM, 'standard' costs nothing (SHIPPING.free).
export const SHIPPING_METHODS = ['standard', 'express'] as const
// Prices in cents, like Stripe; delivery times in business days.
export const SHIPPING = {
  standard: { name: 'Standard shipping', price: 499, days: [5, 7] },
  free: { name: 'Free shipping', price: 0, days: [5, 7] },
  express: { name: 'Express shipping', price: 1499, days: [1, 2] },
} as const
// Shown under the promo field, and sent with a 400 when paying with a code that stopped working.
export const PROMO_INVALID = "This promo code isn't valid or has expired"
