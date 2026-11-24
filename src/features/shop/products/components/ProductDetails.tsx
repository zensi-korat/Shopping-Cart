import type { ReactNode } from 'react'
import { ArrowLeft, CircleAlert, PackageX, Star } from 'lucide-react'
import { Link } from 'react-router'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { useProduct } from '@/features/shared/products/hooks/useProduct'
import { formatCategory, formatPrice } from '@/lib/format'
import { ApiError, getErrorMessage } from '@/services/api'

type ProductDetailsProps = Readonly<{
  id: number
  // What the shopper can do with the loaded product (the page passes the cart button).
  actions: (product: Product) => ReactNode
}>

export function ProductDetails({ id, actions }: ProductDetailsProps) {
  const { data: product, error, isPending, refetch } = useProduct(id)

  if (isPending) return <ProductDetailsSkeleton />

  if (error instanceof ApiError && error.status === 404) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <PackageX className="size-10 text-muted-foreground" />
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">{error.message}</h1>
          <p className="text-sm text-muted-foreground">It may have been removed, or the link is wrong.</p>
        </div>
        <BackButton />
      </div>
    )
  }

  if (!product) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>Couldn't load the product</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <BackButton />

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="aspect-square overflow-hidden rounded-3xl bg-secondary p-8">
          <img src={product.thumbnail} alt={product.title} className="size-full object-contain" />
        </div>

        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{formatCategory(product.category)}</Badge>
            {product.stock > 0 ? (
              <Badge variant="outline">{product.stock} in stock</Badge>
            ) : (
              <Badge variant="destructive">Out of stock</Badge>
            )}
          </div>

          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{product.title}</h1>

          <div className="flex items-center gap-4">
            <span className="text-3xl font-semibold tabular-nums">{formatPrice(product.price)}</span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <Star aria-hidden className="size-4 fill-primary text-primary" />
              <span aria-hidden>{product.rating.toFixed(1)}</span>
              <span className="sr-only">Rated {product.rating.toFixed(1)} out of 5</span>
            </span>
          </div>

          <p className="max-w-prose text-base leading-relaxed text-muted-foreground">{product.description}</p>

          {actions(product)}
        </div>
      </div>
    </div>
  )
}

function BackButton() {
  return (
    <Button variant="ghost" size="sm" asChild className="self-start">
      <Link to={ROUTES.home}>
        <ArrowLeft data-icon="inline-start" />
        All products
      </Link>
    </Button>
  )
}

function ProductDetailsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-32" />
      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <Skeleton className="aspect-square w-full rounded-3xl" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    </div>
  )
}
