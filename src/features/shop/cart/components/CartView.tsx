import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { generatePath, Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { formatPrice } from '@/lib/format'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { CartItem } from '../cart'
import { clearCart, removeFromCart, selectCartCount, selectCartItems, selectCartTotal, setQuantity } from '../cartSlice'

export function CartView() {
  const dispatch = useAppDispatch()
  const items = useAppSelector(selectCartItems)
  const count = useAppSelector(selectCartCount)
  const total = useAppSelector(selectCartTotal)

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <ShoppingCart className="size-10 text-primary" />
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Your cart is empty</h2>
          <p className="text-muted-foreground">Find something you like, and it will wait for you here.</p>
        </div>
        <Button asChild>
          <Link to={ROUTES.home}>Browse products</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <Card>
        <CardContent className="flex flex-col divide-y">
          {items.map((item) => (
            <CartRow key={item.id} item={item} />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-lg font-semibold">Order summary</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex justify-between text-muted-foreground">
            <span>Items</span>
            <span className="tabular-nums">{count}</span>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatPrice(total)}</span>
          </div>
        </CardContent>
        <CardFooter>
          <Button variant="ghost" className="w-full" onClick={() => dispatch(clearCart())}>
            Clear cart
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

type CartRowProps = Readonly<{ item: CartItem }>

function CartRow({ item }: CartRowProps) {
  const dispatch = useAppDispatch()
  const changeQuantity = (quantity: number) => dispatch(setQuantity({ id: item.id, quantity }))

  return (
    <div className="flex gap-4 py-4 first:pt-0 last:pb-0">
      <img src={item.thumbnail} alt="" className="size-20 shrink-0 rounded-xl bg-secondary object-contain p-1" />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <Link
            to={generatePath(ROUTES.product, { id: String(item.id) })}
            className="line-clamp-2 font-medium underline-offset-4 hover:underline"
          >
            {item.title}
          </Link>
          <span className="font-semibold tabular-nums">{formatPrice(item.price * item.quantity)}</span>
        </div>
        <span className="text-sm text-muted-foreground">{formatPrice(item.price)} each</span>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label={`One less ${item.title}`}
              disabled={item.quantity <= 1}
              onClick={() => changeQuantity(item.quantity - 1)}
            >
              <Minus />
            </Button>
            <span className="w-8 text-center tabular-nums">{item.quantity}</span>
            <Button
              variant="outline"
              size="icon"
              aria-label={`One more ${item.title}`}
              disabled={item.quantity >= item.stock}
              onClick={() => changeQuantity(item.quantity + 1)}
            >
              <Plus />
            </Button>
          </div>

          <Button variant="ghost" size="sm" onClick={() => dispatch(removeFromCart(item.id))}>
            <Trash2 data-icon="inline-start" />
            Remove
          </Button>
        </div>
      </div>
    </div>
  )
}
