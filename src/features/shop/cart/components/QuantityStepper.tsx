import { Loader2, Minus, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CART_MESSAGES } from '@/constants/messages'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { type CartItem, getStockNotice } from '../cart'
import { changeQuantity, removeFromCart, selectIsUpdating } from '../cartSlice'

type QuantityStepperProps = Readonly<{
  item: CartItem
  size?: 'default' | 'lg'
  // Where there's no separate Remove button, "−" at 1 removes the item instead of stopping.
  removeAtOne?: boolean
  className?: string
}>

export function QuantityStepper({ item, size = 'default', removeAtOne = false, className }: QuantityStepperProps) {
  const dispatch = useAppDispatch()
  const updating = useAppSelector((state) => selectIsUpdating(state, item.id))
  const removes = removeAtOne && item.quantity === 1
  const buttonClass = cn(size === 'lg' && 'size-11')

  // unwrap() turns a failed request into a rejected promise, so we can show the server's message.
  const changeTo = (quantity: number) =>
    dispatch(changeQuantity({ id: item.id, quantity }))
      .unwrap()
      .then(({ stock }) => {
        const notice = getStockNotice({ title: item.title, quantity, stock })
        if (notice) toast.warning(notice, { id: item.id })
      })
      .catch((message: string) => toast.error(CART_MESSAGES.updateFailed(item.title, message), { id: item.id }))

  return (
    <div role="group" aria-label={`Quantity of ${item.title}`} className={cn('flex items-center gap-1', className)}>
      <Button
        variant="outline"
        size="icon-lg"
        className={buttonClass}
        aria-label={removes ? `Remove ${item.title}` : `One less ${item.title}`}
        disabled={updating || (item.quantity <= 1 && !removeAtOne)}
        onClick={() => (removes ? dispatch(removeFromCart(item.id)) : void changeTo(item.quantity - 1))}
      >
        {removes ? <Trash2 /> : <Minus />}
      </Button>
      <span className="min-w-8 flex-1 text-center font-semibold tabular-nums">
        {updating ? <Loader2 aria-label="Checking stock" className="mx-auto size-4 animate-spin" /> : item.quantity}
      </span>
      <Button
        variant="outline"
        size="icon-lg"
        className={buttonClass}
        aria-label={`One more ${item.title}`}
        disabled={updating || item.quantity >= item.stock}
        onClick={() => void changeTo(item.quantity + 1)}
      >
        <Plus />
      </Button>
    </div>
  )
}
