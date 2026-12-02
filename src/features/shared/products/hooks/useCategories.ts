import { useQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getCategories } from '../api/productsApi'

export function useCategories() {
  return useQuery({
    queryKey: QUERY_KEYS.products.categories,
    queryFn: ({ signal }) => getCategories(signal),
  })
}
