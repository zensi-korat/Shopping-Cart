import express, { type NextFunction, type Request, type Response } from 'express'
import Stripe from 'stripe'
import swaggerUi from 'swagger-ui-express'
import { z } from 'zod'
import {
  CLIENT_URL,
  DOCS_PATH,
  CURRENCY,
  FREE_SHIPPING_FROM,
  PORT,
  SHIPPING,
  SHIPPING_COUNTRIES,
  SHIPPING_METHODS,
} from './constants.ts'
import { openApiDocument } from './openapi.ts'

const productSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  price: z.number(),
  stock: z.number(),
  rating: z.number(),
  thumbnail: z.string(),
})

type Product = z.infer<typeof productSchema>

const productInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  description: z.string().trim(),
  category: z.string().trim().min(1, 'Category is required'),
  price: z.number().positive('Price must be more than 0'),
  stock: z.number().int().min(0, 'Stock cannot be negative'),
  thumbnail: z.url('Thumbnail must be a URL'),
})

// The cart's own copy of each item. The title is only for the message: a deleted product has no title here any more.
const cartCheckInputSchema = z.object({
  items: z.array(z.object({ id: z.number().int(), title: z.string(), quantity: z.number().int().positive() })),
})

// The browser sends only ids and quantities. Prices come from our own array: anyone can edit a price in DevTools.
const checkoutInputSchema = z.object({
  items: z
    .array(z.object({ id: z.number().int(), quantity: z.number().int().positive() }))
    .min(1, 'Your cart is empty'),
  shippingMethod: z.enum(SHIPPING_METHODS).default('standard'),
})

// new Stripe('') throws, so without a key the shop still runs and only the checkout routes answer with an error.
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null
const STRIPE_MISSING = "Stripe isn't set up: add STRIPE_SECRET_KEY to .env and restart the server"

// No database: the data lives in this array until the server restarts.
let products: Product[] = await loadProducts()

async function loadProducts() {
  const response = await fetch('https://dummyjson.com/products?limit=0')
  const data = (await response.json()) as { products: unknown }
  // Zod also drops the DummyJSON fields we don't list.
  return z.array(productSchema).parse(data.products)
}

// The server counts in cents, like Stripe; the app shows dollars. Some of Stripe's amounts may be null.
function toDollars(cents: number | null | undefined) {
  return (cents ?? 0) / 100
}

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

// The ids stay the same when Free replaces Standard, so the shopper's choice survives crossing the limit.
// The free limit uses our prices before any promo code. Subtotal in cents.
// satisfies: TypeScript complains if a method in SHIPPING_METHODS has no option here.
function shippingOptions(subtotal: number) {
  return {
    standard: subtotal >= FREE_SHIPPING_FROM * 100 ? SHIPPING.free : SHIPPING.standard,
    express: SHIPPING.express,
  } satisfies Record<(typeof SHIPPING_METHODS)[number], unknown>
}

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
    lineItems.push({
      quantity,
      price_data: {
        currency: CURRENCY,
        unit_amount: unitAmount,
        product_data: { name: product.title, images: [product.thumbnail] },
      },
    })
  }
  return { lineItems, subtotal }
}

function findIndex(id: string) {
  return products.findIndex((product) => product.id === Number(id))
}

const app = express()
app.use(express.json())
// The API docs page (Swagger UI). Before the fake delay, so the page itself loads fast.
app.use(DOCS_PATH, swaggerUi.serve, swaggerUi.setup(openApiDocument))
// Fake network delay: our server answers in ~1 ms, too fast to see loading states.
app.use((_req, _res, next) => setTimeout(next, 500))

app.get('/api/products', (req, res) => {
  const limit = Number(req.query.limit) || 20
  const skip = Number(req.query.skip) || 0
  res.json({ products: products.slice(skip, skip + limit), total: products.length, skip, limit })
})

app.get('/api/products/:id', (req, res) => {
  const product = products[findIndex(req.params.id)]
  if (!product) return res.status(404).json({ message: 'Product not found' })
  res.json(product)
})

app.post('/api/products', (req, res) => {
  const result = productInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const id = Math.max(0, ...products.map((product) => product.id)) + 1
  const product = { id, rating: 0, ...result.data }
  products.push(product)
  res.status(201).json(product)
})

app.put('/api/products/:id', (req, res) => {
  const index = findIndex(req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Product not found' })

  const result = productInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  products[index] = { id: products[index].id, rating: products[index].rating, ...result.data }
  res.json(products[index])
})

app.patch('/api/products/:id', (req, res) => {
  const index = findIndex(req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Product not found' })

  const result = productInputSchema.partial().safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  products[index] = { ...products[index], ...result.data }
  res.json(products[index])
})

app.delete('/api/products/:id', (req, res) => {
  const index = findIndex(req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Product not found' })

  products = products.filter((_, i) => i !== index)
  res.status(204).end()
})

// The cart keeps an old copy of each product's stock, so it asks here what each item may have now, and why.
// quantity 0 = the item must leave the cart. message is set only when something changed.
app.post('/api/cart/check', (req, res) => {
  const result = cartCheckInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const items = result.data.items.map(({ id, title, quantity }) => {
    const product = products.find((item) => item.id === id)
    if (!product) {
      return { id, quantity: 0, stock: 0, message: `"${title}" is no longer available and was removed from your cart.` }
    }
    if (product.stock === 0) {
      return { id, quantity: 0, stock: 0, message: `"${product.title}" is sold out and was removed from your cart.` }
    }
    if (quantity > product.stock) {
      const message = `Only ${product.stock} of "${product.title}" left, so your cart now has ${product.stock}.`
      return { id, quantity: product.stock, stock: product.stock, message }
    }
    return { id, quantity, stock: product.stock, message: null }
  })
  res.json({ items })
})

// What the order will cost, worked out from our prices. Nothing is saved and Stripe isn't asked.
app.post('/api/checkout/quote', (req, res) => {
  const result = checkoutInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const { subtotal } = priceCart(result.data.items)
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
})

app.post('/api/checkout', async (req, res) => {
  if (!stripe) return res.status(500).json({ message: STRIPE_MISSING })

  const result = checkoutInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const { lineItems, subtotal } = priceCart(result.data.items)

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: lineItems,
    shipping_address_collection: { allowed_countries: [...SHIPPING_COUNTRIES] },
    // Only the shopper's choice, so Stripe's page charges what our summary showed.
    shipping_options: [shippingRate(shippingOptions(subtotal)[result.data.shippingMethod])],
    allow_promotion_codes: true,
    // Stripe fills in {CHECKOUT_SESSION_ID} itself, so the success page knows which payment to check.
    success_url: `${CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${CLIENT_URL}/cart`,
  })
  res.status(201).json({ url: session.url })
})

// Landing on the success URL proves nothing (anyone can type it), so we ask Stripe whether it was paid.
app.get('/api/checkout/sessions/:id', async (req, res) => {
  if (!stripe) return res.status(500).json({ message: STRIPE_MISSING })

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
    email: session.customer_details?.email ?? null,
    shippingAddress: shipping
      ? {
          name: shipping.name,
          line1: shipping.address.line1,
          line2: shipping.address.line2,
          city: shipping.address.city,
          state: shipping.address.state,
          postalCode: shipping.address.postal_code,
          country: shipping.address.country,
        }
      : null,
  })
})

// Express's default error page is HTML; the app expects { message } like every other error.
// Stripe's errors keep the HTTP code in `statusCode` (e.g. 404 "No such checkout.session").
app.use(
  (error: Error & { status?: number; statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
    res.status(error.status ?? error.statusCode ?? 500).json({ message: error.message })
  },
)

app.listen(PORT, () =>
  console.log(`API ready on http://localhost:${PORT} (${products.length} products), docs on ${DOCS_PATH}`),
)
