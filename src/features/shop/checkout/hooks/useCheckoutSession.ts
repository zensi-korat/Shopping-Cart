import { useQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getCheckoutSession } from '../api/checkoutApi'

export function useCheckoutSession(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.checkout.session(id),
    queryFn: ({ signal }) => getCheckoutSession(id, signal),
    enabled: id !== '',
  })
}
