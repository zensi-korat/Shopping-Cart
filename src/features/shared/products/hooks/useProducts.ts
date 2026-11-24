import { useInfiniteQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getProducts } from '../api/productsApi'

const PAGE_SIZE = 20

export function useProducts() {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.products.list,
    queryFn: ({ pageParam, signal }) => getProducts({ skip: pageParam, limit: PAGE_SIZE }, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextSkip = lastPage.skip + lastPage.limit
      return nextSkip < lastPage.total ? nextSkip : undefined
    },
  })
}
