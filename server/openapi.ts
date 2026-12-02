// The API description (OpenAPI 3.1) shown by Swagger UI at /api/docs. Written by hand: when a route changes in
// index.ts, update it here too.

const errorResponse = (description: string, example: string) => ({
  description,
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/Error' }, example: { message: example } },
  },
})

const productIdParameter = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'The product id.',
  schema: { type: 'integer', example: 1 },
}

const notFound = errorResponse('No product with this id.', 'Product not found')
const invalidBody = errorResponse(
  'The body failed validation. The message lists every problem.',
  '✖ Title is required\n  → at title',
)

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Shop learning API',
    version: '1.0.0',
    description: [
      'The Express server behind the shop. **No database:** products are loaded once from DummyJSON when the',
      'server starts and live in memory, so every restart resets them.',
      '',
      '- Every answer is JSON. Every error is `{ "message": "…" }` with a fitting HTTP status.',
      '- Every request waits **500 ms** on purpose, so loading states are visible in the app.',
      '- Prices are in **US dollars**. Stripe runs in **test mode**: pay with card `4242 4242 4242 4242`.',
    ].join('\n'),
  },
  servers: [{ url: 'http://localhost:3001', description: 'Local server (npm run server)' }],
  tags: [
    { name: 'Products', description: 'The catalogue. Shoppers read it; the admin pages change it.' },
    { name: 'Cart', description: 'The cart itself lives in the browser (Redux + localStorage); this checks it.' },
    { name: 'Checkout', description: 'Prices the order and hands the payment over to Stripe Checkout.' },
  ],
  paths: {
    '/api/products': {
      get: {
        tags: ['Products'],
        summary: 'List products, one page at a time',
        description: "Used by the catalogue's infinite scroll: each page asks for the next `skip`.",
        parameters: [
          {
            name: 'limit',
            in: 'query',
            description: 'How many products to return. Default 20.',
            schema: { type: 'integer', default: 20 },
          },
          {
            name: 'skip',
            in: 'query',
            description: 'How many products to skip from the start. Default 0.',
            schema: { type: 'integer', default: 0 },
          },
          {
            name: 'category',
            in: 'query',
            description: 'Only products in this category (a slug from `GET /api/categories`). Leave out for all.',
            schema: { type: 'string', example: 'beauty' },
          },
        ],
        responses: {
          200: {
            description:
              'One page of products, and the total count (of this category, if given) so the app knows when to stop.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductPage' } } },
          },
        },
      },
      post: {
        tags: ['Products'],
        summary: 'Create a product (admin)',
        description: 'The server picks the new `id` (highest + 1) and sets `rating` to 0.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } },
        },
        responses: {
          201: {
            description: 'Created. The answer is the new product.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } },
          },
          400: invalidBody,
        },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Products'],
        summary: 'List the categories',
        description:
          "Every category that has at least one product, with how many it has. Biggest first, then A–Z. Used by the catalogue's chips.",
        responses: {
          200: {
            description: 'Category slugs and their product counts.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { slug: { type: 'string' }, count: { type: 'integer' } },
                    required: ['slug', 'count'],
                  },
                },
                example: [
                  { slug: 'kitchen-accessories', count: 30 },
                  { slug: 'groceries', count: 27 },
                ],
              },
            },
          },
        },
      },
    },
    '/api/products/{id}': {
      parameters: [productIdParameter],
      get: {
        tags: ['Products'],
        summary: 'Get one product',
        description: 'Used by the product page.',
        responses: {
          200: {
            description: 'The product.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } },
          },
          404: notFound,
        },
      },
      put: {
        tags: ['Products'],
        summary: 'Replace a product (admin)',
        description: 'Every field must be sent. `id` and `rating` are kept.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } },
        },
        responses: {
          200: {
            description: 'The updated product.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } },
          },
          400: invalidBody,
          404: notFound,
        },
      },
      patch: {
        tags: ['Products'],
        summary: 'Change some fields of a product (admin)',
        description: 'Send only the fields to change, e.g. `{ "stock": 0 }`. The others are kept.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ProductPatch' },
              example: { stock: 0 },
            },
          },
        },
        responses: {
          200: {
            description: 'The updated product.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } },
          },
          400: invalidBody,
          404: notFound,
        },
      },
      delete: {
        tags: ['Products'],
        summary: 'Delete a product (admin)',
        responses: { 204: { description: 'Deleted. No body.' }, 404: notFound },
      },
    },
    '/api/cart/check': {
      post: {
        tags: ['Cart'],
        summary: 'Check the cart against the current stock',
        description: [
          'The cart keeps an old copy of each product. The app sends the cart here when the cart page opens',
          '(and on window focus) and gets back, for each item, the quantity it may keep now.',
          '',
          '- `quantity: 0` → the item must leave the cart (deleted or sold out).',
          '- `message` is set only when something changed; the app shows it as a toast.',
          '',
          'The `title` is only used in the message for a deleted product (the server no longer has its title).',
        ].join('\n'),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CartCheckInput' },
              example: { items: [{ id: 1, title: 'Essence Mascara Lash Princess', quantity: 150 }] },
            },
          },
        },
        responses: {
          200: {
            description: 'One entry per item, in the same order.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CartCheckResult' },
                example: {
                  items: [
                    {
                      id: 1,
                      quantity: 99,
                      stock: 99,
                      message: 'Only 99 of "Essence Mascara Lash Princess" left, so your cart now has 99.',
                    },
                  ],
                },
              },
            },
          },
          400: invalidBody,
        },
      },
    },
    '/api/checkout/quote': {
      post: {
        tags: ['Checkout'],
        summary: 'Work out what the order costs',
        description: [
          "Prices the order from the **server's own** prices (never the browser's) and lists the shipping",
          'options. Nothing is saved. Stripe is only asked when a `promoCode` is sent (codes live in the Stripe',
          'Dashboard), so without a code this works without a Stripe key.',
          '',
          'From **$300** of items **after the discount**, `standard` shipping becomes "Free shipping" ($0).',
          '`express` always costs extra.',
          '',
          "**A bad promo code doesn't fail the quote:** the bill comes back without a discount and `promoError` says",
          'why, so the app can show it under the promo field.',
          '',
          "It only reads, but it's a POST because the cart goes in the body.",
        ].join('\n'),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CheckoutOrder' },
              example: { items: [{ id: 1, quantity: 1 }], shippingMethod: 'standard', promoCode: 'welcome10' },
            },
          },
        },
        responses: {
          200: {
            description: 'The price of the order. Amounts in dollars.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CheckoutQuote' },
                example: {
                  subtotal: 9.99,
                  shippingOptions: [
                    { id: 'standard', name: 'Standard shipping', price: 4.99, days: [5, 7] },
                    { id: 'express', name: 'Express shipping', price: 14.99, days: [1, 2] },
                  ],
                  shipping: { id: 'standard', name: 'Standard shipping', price: 4.99 },
                  discount: 1,
                  promoCode: 'WELCOME10',
                  promoError: null,
                  total: 13.98,
                },
              },
            },
          },
          400: errorResponse('Empty cart or an unknown shipping method.', '✖ Your cart is empty\n  → at items'),
          404: errorResponse('A product was deleted.', 'A product in your cart is no longer available'),
          409: errorResponse('Not enough in stock.', 'Only 99 of "Essence Mascara Lash Princess" left'),
        },
      },
    },
    '/api/checkout': {
      post: {
        tags: ['Checkout'],
        summary: 'Start a payment (create a Stripe Checkout Session)',
        description: [
          'Checks the cart and the promo code again (like the quote) and creates a Stripe Checkout Session with the',
          "chosen shipping option and the code's discount. Stripe's own promo field is off: the code is chosen in",
          "the app. The app then sends the browser to the returned `url` (Stripe's payment page).",
          '',
          'After paying, Stripe sends the shopper to `/checkout/success?session_id=…`; cancelling goes back to `/cart`.',
          '',
          "**Try it out** returns a real test-mode URL: open it in a tab to see Stripe's page.",
        ].join('\n'),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CheckoutOrder' },
              example: { items: [{ id: 1, quantity: 1 }], shippingMethod: 'standard' },
            },
          },
        },
        responses: {
          201: {
            description: 'The session was created. Send the shopper to `url`.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['url'],
                  properties: { url: { type: 'string', format: 'uri', description: "Stripe's payment page." } },
                },
                example: { url: 'https://checkout.stripe.com/c/pay/cs_test_…' },
              },
            },
          },
          400: errorResponse(
            "Empty cart, an unknown shipping method, or a promo code that isn't valid (any more).",
            "This promo code isn't valid or has expired",
          ),
          404: errorResponse('A product was deleted.', 'A product in your cart is no longer available'),
          409: errorResponse('Not enough in stock.', 'Only 99 of "Essence Mascara Lash Princess" left'),
          500: errorResponse(
            'No Stripe key on the server.',
            "Stripe isn't set up: add STRIPE_SECRET_KEY to .env and restart the server",
          ),
        },
      },
    },
    '/api/checkout/sessions/{id}': {
      get: {
        tags: ['Checkout'],
        summary: 'Check whether a payment went through',
        description: [
          'Landing on the success URL proves nothing (anyone can type it), so the success page asks here, and the',
          "server asks Stripe. Returns the breakdown and the delivery address typed on Stripe's page.",
        ].join('\n'),
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'The Checkout Session id from the success URL (`session_id`), e.g. `cs_test_…`.',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'The session. Amounts in dollars.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/CheckoutSession' } } },
          },
          404: errorResponse(
            "Stripe doesn't know this id (Stripe's own message).",
            '[req_…] No such checkout.session: nope',
          ),
          500: errorResponse(
            'No Stripe key on the server.',
            "Stripe isn't set up: add STRIPE_SECRET_KEY to .env and restart the server",
          ),
        },
      },
    },
  },
  components: {
    schemas: {
      Error: {
        type: 'object',
        required: ['message'],
        properties: { message: { type: 'string', description: 'A message the app can show as it is.' } },
      },
      Product: {
        type: 'object',
        required: ['id', 'title', 'description', 'category', 'price', 'stock', 'rating', 'thumbnail'],
        properties: {
          id: { type: 'integer', example: 1 },
          title: { type: 'string', example: 'Essence Mascara Lash Princess' },
          description: { type: 'string' },
          category: { type: 'string', example: 'beauty' },
          price: { type: 'number', description: 'In US dollars.', example: 9.99 },
          stock: { type: 'integer', example: 99 },
          rating: { type: 'number', example: 2.56 },
          thumbnail: { type: 'string', format: 'uri' },
        },
      },
      ProductPage: {
        type: 'object',
        required: ['products', 'total', 'skip', 'limit'],
        properties: {
          products: { type: 'array', items: { $ref: '#/components/schemas/Product' } },
          total: { type: 'integer', description: 'How many products exist in all.', example: 194 },
          skip: { type: 'integer', example: 0 },
          limit: { type: 'integer', example: 20 },
        },
      },
      ProductInput: {
        type: 'object',
        required: ['title', 'description', 'category', 'price', 'stock', 'thumbnail'],
        properties: {
          title: { type: 'string', minLength: 1, example: 'Blue mug' },
          description: { type: 'string', example: 'Holds coffee.' },
          category: { type: 'string', minLength: 1, example: 'kitchen-accessories' },
          price: { type: 'number', exclusiveMinimum: 0, example: 12.5 },
          stock: { type: 'integer', minimum: 0, example: 10 },
          thumbnail: { type: 'string', format: 'uri', example: 'https://cdn.dummyjson.com/placeholder.png' },
        },
      },
      ProductPatch: {
        description: 'Any of the ProductInput fields, with the same rules.',
        type: 'object',
        properties: {
          title: { type: 'string', minLength: 1 },
          description: { type: 'string' },
          category: { type: 'string', minLength: 1 },
          price: { type: 'number', exclusiveMinimum: 0 },
          stock: { type: 'integer', minimum: 0 },
          thumbnail: { type: 'string', format: 'uri' },
        },
      },
      CartCheckInput: {
        type: 'object',
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'title', 'quantity'],
              properties: {
                id: { type: 'integer' },
                title: { type: 'string' },
                quantity: { type: 'integer', minimum: 1 },
              },
            },
          },
        },
      },
      CartCheckResult: {
        type: 'object',
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'quantity', 'stock', 'message'],
              properties: {
                id: { type: 'integer' },
                quantity: { type: 'integer', description: 'What the cart may keep now. 0 = remove the item.' },
                stock: { type: 'integer', description: 'The current stock (0 for a deleted product).' },
                message: { type: ['string', 'null'], description: 'Set only when something changed.' },
              },
            },
          },
        },
      },
      CheckoutOrder: {
        type: 'object',
        required: ['items'],
        description: 'Only ids and quantities: the server looks up the prices itself.',
        properties: {
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              required: ['id', 'quantity'],
              properties: { id: { type: 'integer' }, quantity: { type: 'integer', minimum: 1 } },
            },
          },
          shippingMethod: {
            type: 'string',
            enum: ['standard', 'express'],
            default: 'standard',
            description: 'From $300 of items (after the discount), `standard` is free.',
          },
          promoCode: {
            type: 'string',
            default: '',
            description: "A promotion code from the Stripe Dashboard, any case (e.g. `welcome10`). '' = none.",
          },
        },
      },
      ShippingOption: {
        type: 'object',
        required: ['id', 'name', 'price', 'days'],
        properties: {
          id: { type: 'string', enum: ['standard', 'express'] },
          name: { type: 'string', example: 'Standard shipping' },
          price: { type: 'number', description: 'In dollars. 0 = free.', example: 4.99 },
          days: {
            type: 'array',
            description: 'Delivery estimate in business days: [from, to].',
            items: { type: 'integer' },
            minItems: 2,
            maxItems: 2,
            example: [5, 7],
          },
        },
      },
      CheckoutQuote: {
        type: 'object',
        required: ['subtotal', 'shippingOptions', 'shipping', 'discount', 'promoCode', 'promoError', 'total'],
        properties: {
          subtotal: { type: 'number', description: 'The items, before shipping.' },
          shippingOptions: { type: 'array', items: { $ref: '#/components/schemas/ShippingOption' } },
          shipping: {
            type: 'object',
            description: 'The chosen option.',
            required: ['id', 'name', 'price'],
            properties: {
              id: { type: 'string', enum: ['standard', 'express'] },
              name: { type: 'string' },
              price: { type: 'number' },
            },
          },
          discount: { type: 'number', description: "The promo code's discount on the items. 0 = none." },
          promoCode: {
            type: ['string', 'null'],
            description: 'The applied code as Stripe spells it (`WELCOME10`). null = none, or it failed.',
          },
          promoError: {
            type: ['string', 'null'],
            description: "Why the code wasn't applied. null = no code, or it worked.",
            example: "This promo code isn't valid or has expired",
          },
          total: { type: 'number', description: 'subtotal − discount + shipping.' },
        },
      },
      CheckoutSession: {
        type: 'object',
        required: [
          'status',
          'subtotal',
          'discount',
          'shipping',
          'shippingMethod',
          'amountTotal',
          'email',
          'shippingAddress',
        ],
        properties: {
          status: {
            type: 'string',
            description: "Stripe's payment_status: `paid`, `unpaid` or `no_payment_required`.",
            example: 'paid',
          },
          subtotal: { type: 'number', description: 'The items.' },
          discount: { type: 'number', description: 'Taken off by a promo code. 0 = none.' },
          shipping: { type: 'number', description: '0 = free.' },
          shippingMethod: { type: ['string', 'null'], example: 'Express shipping' },
          amountTotal: { type: 'number', description: 'What was charged: subtotal − discount + shipping.' },
          email: { type: ['string', 'null'] },
          shippingAddress: {
            type: ['object', 'null'],
            description: "Parts a country doesn't use (no state in the UK) are null.",
            properties: {
              name: { type: ['string', 'null'] },
              line1: { type: ['string', 'null'] },
              line2: { type: ['string', 'null'] },
              city: { type: ['string', 'null'] },
              state: { type: ['string', 'null'] },
              postalCode: { type: ['string', 'null'] },
              country: { type: ['string', 'null'], description: 'ISO code, e.g. GB.' },
            },
          },
        },
      },
    },
  },
}
