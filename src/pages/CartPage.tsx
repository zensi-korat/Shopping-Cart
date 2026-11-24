import { PageHeader } from '@/components/page'
import { CartView } from '@/features/shop/cart/components/CartView'

export function CartPage() {
  return (
    <>
      <PageHeader title="Your cart" />
      <CartView />
    </>
  )
}
