// Every TanStack Query key. Invalidating a shorter key (QUERY_KEYS.products.all)
// refreshes every key that starts with it.
export const QUERY_KEYS = {
  products: {
    all: ['products'],
    // null = every product. Each category is its own key, so each has its own cache and request.
    list: (category: string | null = null) => ['products', 'list', category],
    detail: (id: number) => ['products', 'detail', id],
    // Under 'products', so a product change (invalidating products.all) refreshes the category chips too.
    categories: ['products', 'categories'],
  },
  checkout: {
    // The order (items, shipping method, promo code) is part of the key: a different order is a different quote.
    quote: (order: { items: { id: number; quantity: number }[]; shippingMethod: string; promoCode: string }) => [
      'checkout',
      'quote',
      order,
    ],
    session: (id: string) => ['checkout', 'session', id],
  },
} as const
