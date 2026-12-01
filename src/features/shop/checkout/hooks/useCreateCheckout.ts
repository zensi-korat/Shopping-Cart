import { useMutation } from '@tanstack/react-query'
import { createCheckout } from '../api/checkoutApi'

// No cached query changes here, so there's nothing to invalidate.
export function useCreateCheckout() {
  return useMutation({
    mutationFn: createCheckout,
    // Stripe's payment page is another website, so a full page load, not React Router's navigate().
    onSuccess: ({ url }) => window.location.assign(url),
  })
}
