// Every page path in the app. Paths with params (":id") are filled with React Router's `generatePath`.
export const ROUTES = {
  home: '/',
  product: '/products/:id',
  cart: '/cart',
  checkout: '/checkout',
  // Stripe sends the shopper here after paying (server/index.ts builds the full URL).
  checkoutSuccess: '/checkout/success',
  admin: {
    products: '/admin/products',
    newProduct: '/admin/products/new',
    editProduct: '/admin/products/:id/edit',
  },
} as const
