import { useParams } from 'react-router'
import { AddToCartButton } from '@/features/shop/cart/components/AddToCartButton'
import { ProductDetails } from '@/features/shop/products/components/ProductDetails'

export function ProductPage() {
  const { id } = useParams()

  // The URL gives a string; the cache key (and the card's prefetch) use a number.
  return <ProductDetails id={Number(id)} actions={(product) => <AddToCartButton product={product} size="lg" />} />
}
