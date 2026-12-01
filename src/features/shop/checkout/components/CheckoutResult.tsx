import { CircleAlert, CircleCheck, Clock } from 'lucide-react'
import { Link } from 'react-router'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { CHECKOUT_MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { formatPrice } from '@/lib/format'
import { getErrorMessage } from '@/services/api'
import type { CheckoutSession } from '../api/checkoutSchema'
import { formatShippingPrice } from '../checkout'
import { useCheckoutSession } from '../hooks/useCheckoutSession'
import { SummaryRow } from './SummaryRow'

type CheckoutResultProps = Readonly<{ sessionId: string }>

export function CheckoutResult({ sessionId }: CheckoutResultProps) {
  const { data: session, error, isPending, refetch } = useCheckoutSession(sessionId)

  if (!sessionId) {
    return (
      <Alert>
        <CircleAlert />
        <AlertTitle>No payment to show</AlertTitle>
        <AlertDescription>{CHECKOUT_MESSAGES.missingSession}</AlertDescription>
      </Alert>
    )
  }

  if (isPending) return <Skeleton className="h-56 w-full max-w-lg rounded-3xl" />

  if (!session) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>Couldn't check your payment</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  const isPaid = session.status === 'paid'

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            {isPaid ? (
              <CircleCheck className="size-6 text-primary" />
            ) : (
              <Clock className="size-6 text-muted-foreground" />
            )}
            {isPaid ? 'Payment received' : 'Payment not confirmed'}
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {isPaid ? (
          <>
            <SummaryRow label="Items" value={formatPrice(session.subtotal)} />
            {session.discount > 0 && <SummaryRow label="Discount" value={`-${formatPrice(session.discount)}`} />}
            <SummaryRow label={session.shippingMethod ?? 'Shipping'} value={formatShippingPrice(session.shipping)} />
            <div className="flex justify-between text-base font-semibold">
              <span>Total paid</span>
              <span className="tabular-nums">{formatPrice(session.amountTotal)}</span>
            </div>
            {session.shippingAddress && <ShippingAddress address={session.shippingAddress} />}
            {session.email && <p className="text-muted-foreground">Paid by {session.email}</p>}
          </>
        ) : (
          <p className="text-muted-foreground">{CHECKOUT_MESSAGES.notPaid}</p>
        )}
      </CardContent>
      <CardFooter>
        <Button asChild className="w-full">
          <Link to={isPaid ? ROUTES.home : ROUTES.cart}>{isPaid ? 'Keep shopping' : 'Back to cart'}</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}

type ShippingAddressProps = Readonly<{ address: NonNullable<CheckoutSession['shippingAddress']> }>

function ShippingAddress({ address }: ShippingAddressProps) {
  // Empty parts are left out, so a UK address doesn't get a stray comma for the missing state.
  const lines = [
    address.name,
    address.line1,
    address.line2,
    [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-1 border-t pt-3">
      <span className="font-medium">Ships to</span>
      <address className="text-muted-foreground not-italic">
        {lines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </address>
    </div>
  )
}
