import { queryOptions, useQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getProduct } from '../api/productsApi'

// Shared by useProduct and the card's prefetch, so both use the same key and request.
export function productQueryOptions(id: number) {
  return queryOptions({
    queryKey: QUERY_KEYS.products.detail(id),
    queryFn: ({ signal }) => getProduct(id, signal),
  })
}

export function useProduct(id: number) {
  return useQuery(productQueryOptions(id))
}
