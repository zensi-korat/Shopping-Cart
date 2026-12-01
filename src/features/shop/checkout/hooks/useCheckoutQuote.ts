import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { getCheckoutQuote, type CheckoutOrder } from '../api/checkoutApi'

export function useCheckoutQuote(order: CheckoutOrder) {
  return useQuery({
    queryKey: QUERY_KEYS.checkout.quote(order),
    queryFn: ({ signal }) => getCheckoutQuote(order, signal),
    enabled: order.items.length > 0,
    // Keep showing the old numbers while the new quote loads, instead of a skeleton on every change.
    placeholderData: keepPreviousData,
  })
}
