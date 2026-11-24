// Every TanStack Query key. Invalidating a shorter key (QUERY_KEYS.products.all)
// refreshes every key that starts with it.
export const QUERY_KEYS = {
  products: {
    all: ['products'],
    list: ['products', 'list'],
    detail: (id: number) => ['products', 'detail', id],
  },
} as const
