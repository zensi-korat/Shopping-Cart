import { ArrowRight, ShoppingCart, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { generatePath, Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { formatPrice } from '@/lib/format'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { CartItem } from '../cart'
import { clearCart, refreshCart, removeFromCart, selectCartCount, selectCartItems, selectCartTotal } from '../cartSlice'
import { QuantityStepper } from './QuantityStepper'

export function CartView() {
  const dispatch = useAppDispatch()
  const items = useAppSelector(selectCartItems)
  const count = useAppSelector(selectCartCount)
  const total = useAppSelector(selectCartTotal)

  useEffect(() => {
    const refresh = () =>
      dispatch(refreshCart())
        .unwrap()
        .then((updates) => {
          // One toast per id: the check runs again on focus (and twice in development, StrictMode).
          for (const { id, message } of updates) if (message) toast.warning(message, { id })
        })
        .catch((message: string) => toast.error(message, { id: 'cart-check' }))

    void refresh()
    // The stock may change in another tab (e.g. Admin), so check again whenever you come back to this one.
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [dispatch])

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
        <CardFooter className="flex-col gap-2">
          <Button asChild size="lg" className="w-full">
            <Link to={ROUTES.checkout}>
              Checkout
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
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
          <QuantityStepper item={item} />

          <Button variant="ghost" size="sm" onClick={() => dispatch(removeFromCart(item.id))}>
            <Trash2 data-icon="inline-start" />
            Remove
          </Button>
        </div>
      </div>
    </div>
  )
}
