import { PageHeader } from '@/components/page'
import { selectCartItems } from '@/features/shop/cart/cartSlice'
import { CheckoutView } from '@/features/shop/checkout/components/CheckoutView'
import { useAppSelector } from '@/store/hooks'

export function CheckoutPage() {
  const items = useAppSelector(selectCartItems)

  return (
    <>
      <PageHeader title="Checkout" />
      <CheckoutView items={items} />
    </>
  )
}
