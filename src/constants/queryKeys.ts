// Every TanStack Query key. Invalidating a shorter key (QUERY_KEYS.products.all)
// refreshes every key that starts with it.
export const QUERY_KEYS = {
  products: {
    all: ['products'],
    list: ['products', 'list'],
    detail: (id: number) => ['products', 'detail', id],
  },
  checkout: {
    // The order (items + shipping method) is part of the key: a different order is a different quote.
    quote: (order: { items: { id: number; quantity: number }[]; shippingMethod: string }) => [
      'checkout',
      'quote',
      order,
    ],
    session: (id: string) => ['checkout', 'session', id],
  },
} as const
