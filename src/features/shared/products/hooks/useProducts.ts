import { useInfiniteQuery } from '@tanstack/react-query'
import { PRODUCTS_PAGE_SIZE } from '@/constants/products'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getProducts } from '../api/productsApi'

// null = every product.
export function useProducts(category: string | null = null) {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.products.list(category),
    queryFn: ({ pageParam, signal }) =>
      getProducts({ skip: pageParam, limit: PRODUCTS_PAGE_SIZE, category: category ?? undefined }, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextSkip = lastPage.skip + lastPage.limit
      return nextSkip < lastPage.total ? nextSkip : undefined
    },
  })
}
