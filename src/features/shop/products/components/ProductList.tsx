import { ArrowUp, CircleAlert, Loader2, PackageOpen, Star } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { generatePath, Link } from 'react-router'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { productQueryOptions } from '@/features/shared/products/hooks/useProduct'
import { useProducts } from '@/features/shared/products/hooks/useProducts'
import { formatCategory, formatPrice } from '@/lib/format'
import { getErrorMessage } from '@/services/api'

const GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4'

export function ProductList() {
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useProducts()
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sentinel = sentinelRef.current
    // Not while a page is loading, and not after a failed page (it would retry in a loop).
    if (!sentinel || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage()
      },
      { rootMargin: '400px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])

  if (isPending) {
    return (
      <div className={GRID}>
        {Array.from({ length: 8 }, (_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  if (!data) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>Couldn't load products</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  const products = data.pages.flatMap((page) => page.products)

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
        <PackageOpen className="size-10" />
        <p>No products yet.</p>
      </div>
    )
  }

  return (
    <>
      <div className={GRID}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <div
        ref={sentinelRef}
        role="status"
        className="flex flex-wrap items-center justify-center gap-3 py-6 text-center text-sm text-muted-foreground"
      >
        {isFetchingNextPage && (
          <>
            <Loader2 className="size-4 animate-spin" />
            Loading more products…
          </>
        )}
        {isFetchNextPageError && (
          <>
            <span>
              <span className="font-medium text-foreground">Couldn't load more products.</span> {getErrorMessage(error)}
            </span>
            <Button variant="outline" size="sm" onClick={() => void fetchNextPage()}>
              Retry
            </Button>
          </>
        )}
        {!hasNextPage && (
          <>
            That's all {data.pages[0].total} products.
            <Button variant="ghost" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <ArrowUp data-icon="inline-start" />
              Back to top
            </Button>
          </>
        )}
      </div>
    </>
  )
}

type ProductCardProps = Readonly<{ product: Product }>

function ProductCard({ product }: ProductCardProps) {
  const queryClient = useQueryClient()
  const prefetch = () => void queryClient.prefetchQuery(productQueryOptions(product.id))

  return (
    <Link
      to={generatePath(ROUTES.product, { id: String(product.id) })}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Card className="h-full pt-0 transition-shadow group-hover:shadow-lg group-hover:shadow-foreground/5">
        <div className="aspect-square overflow-hidden bg-secondary p-4">
          <img
            src={product.thumbnail}
            alt=""
            loading="lazy"
            className="size-full object-contain transition-transform duration-300 ease-out motion-safe:group-hover:scale-105"
          />
        </div>
        <CardHeader>
          <CardDescription>{formatCategory(product.category)}</CardDescription>
          <CardTitle>
            <h3 className="line-clamp-2 font-sans text-sm leading-snug font-medium sm:text-base">{product.title}</h3>
          </CardTitle>
        </CardHeader>
        <CardContent className="mt-auto flex items-center justify-between gap-2">
          <span className="text-lg font-semibold tabular-nums">{formatPrice(product.price)}</span>
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <Star aria-hidden className="size-4 fill-primary text-primary" />
            <span aria-hidden>{product.rating.toFixed(1)}</span>
            <span className="sr-only">Rated {product.rating.toFixed(1)} out of 5</span>
          </span>
        </CardContent>
      </Card>
    </Link>
  )
}

function ProductCardSkeleton() {
  return (
    <Card className="h-full pt-0">
      <Skeleton className="aspect-square w-full rounded-none" />
      <CardHeader>
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
      </CardHeader>
      <CardContent className="mt-auto flex items-center justify-between">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-4 w-10" />
      </CardContent>
    </Card>
  )
}
