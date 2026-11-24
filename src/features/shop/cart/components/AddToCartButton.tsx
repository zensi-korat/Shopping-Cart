import { ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { CartItem } from '../cart'
import { addToCart, selectCartItems } from '../cartSlice'

type AddToCartButtonProps = Readonly<{ product: Omit<CartItem, 'quantity'> }>

export function AddToCartButton({ product }: AddToCartButtonProps) {
  const dispatch = useAppDispatch()
  const inCart = useAppSelector((state) => selectCartItems(state).find((item) => item.id === product.id)?.quantity ?? 0)

  let label = 'Add to cart'
  if (product.stock === 0) label = 'Out of stock'
  else if (inCart >= product.stock) label = 'All stock is in your cart'

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        size="lg"
        className="h-11 px-5"
        disabled={inCart >= product.stock}
        onClick={() => dispatch(addToCart(product))}
      >
        <ShoppingCart data-icon="inline-start" />
        {label}
      </Button>
      {inCart > 0 && (
        <Link to={ROUTES.cart} className="text-sm text-muted-foreground underline underline-offset-4">
          {inCart} in your cart
        </Link>
      )}
    </div>
  )
}
