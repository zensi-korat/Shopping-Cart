import { ArrowRight, ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { CartItem } from '../cart'
import { addToCart, selectCartItems } from '../cartSlice'
import { QuantityStepper } from './QuantityStepper'

type AddToCartButtonProps = Readonly<{
  product: Omit<CartItem, 'quantity'>
  // 'lg' is the product page: bigger, with a "View cart" link once the item is in the cart.
  size?: 'default' | 'lg'
}>

export function AddToCartButton({ product, size = 'default' }: AddToCartButtonProps) {
  const dispatch = useAppDispatch()
  const item = useAppSelector((state) => selectCartItems(state).find((cartItem) => cartItem.id === product.id))
  const large = size === 'lg'

  if (!item) {
    return (
      <Button
        size="lg"
        className={cn(large ? 'h-11 self-start px-5' : 'w-full')}
        disabled={product.stock === 0}
        onClick={() => dispatch(addToCart(product))}
      >
        <ShoppingCart data-icon="inline-start" />
        {product.stock === 0 ? 'Out of stock' : 'Add to cart'}
      </Button>
    )
  }

  if (!large) return <QuantityStepper item={item} removeAtOne />

  return (
    <div className="flex flex-wrap items-center gap-3">
      <QuantityStepper item={item} size="lg" removeAtOne className="w-40" />
      <Button variant="outline" size="lg" asChild className="h-11 px-5">
        <Link to={ROUTES.cart}>
          View cart
          <ArrowRight data-icon="inline-end" />
        </Link>
      </Button>
      {item.quantity >= item.stock && (
        <p className="basis-full text-sm text-muted-foreground">That's all we have in stock.</p>
      )}
    </div>
  )
}
