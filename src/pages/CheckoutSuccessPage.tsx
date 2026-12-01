import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/page'
import { clearCart } from '@/features/shop/cart/cartSlice'
import { CheckoutResult } from '@/features/shop/checkout/components/CheckoutResult'
import { useCheckoutSession } from '@/features/shop/checkout/hooks/useCheckoutSession'
import { useAppDispatch } from '@/store/hooks'

export function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('session_id') ?? ''
  const dispatch = useAppDispatch()
  // Same query key as CheckoutResult, so it's one request to the server.
  const isPaid = useCheckoutSession(sessionId).data?.status === 'paid'

  // The cart is emptied only after Stripe confirms, not just because this URL was opened.
  useEffect(() => {
    if (isPaid) dispatch(clearCart())
  }, [isPaid, dispatch])

  return (
    <>
      <PageHeader title="Checkout" />
      <CheckoutResult sessionId={sessionId} />
    </>
  )
}
