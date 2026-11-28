import { useInfiniteQuery } from '@tanstack/react-query'
import { PRODUCTS_PAGE_SIZE } from '@/constants/products'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getProducts } from '../api/productsApi'

export function useProducts() {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.products.list,
    queryFn: ({ pageParam, signal }) => getProducts({ skip: pageParam, limit: PRODUCTS_PAGE_SIZE }, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextSkip = lastPage.skip + lastPage.limit
      return nextSkip < lastPage.total ? nextSkip : undefined
    },
  })
}
