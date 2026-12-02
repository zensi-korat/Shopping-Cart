import { ArrowUp, CircleAlert, Loader2, PackageOpen, Star } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { generatePath, Link } from 'react-router'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { PRODUCT_GRID } from '@/constants/products'
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { productQueryOptions } from '@/features/shared/products/hooks/useProduct'
import { useProducts } from '@/features/shared/products/hooks/useProducts'
import { formatCategory, formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/services/api'
import { getColumns } from '../products'

type ProductListProps = Readonly<{
  // null = every product.
  category: string | null
  // What the shopper can do with each product (the page passes the cart button).
  actions: (product: Product) => ReactNode
}>

export function ProductList({ category, actions }: ProductListProps) {
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useProducts(category)
  const listRef = useRef<HTMLDivElement>(null)
  const [columns, setColumns] = useState(() => getColumns(window.innerWidth))

  useEffect(() => {
    const onResize = () => setColumns(getColumns(window.innerWidth))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const products = data?.pages.flatMap((page) => page.products) ?? []
  const rows = Array.from({ length: Math.ceil(products.length / columns) }, (_, index) =>
    products.slice(index * columns, (index + 1) * columns),
  )

  // The warning is about the React Compiler, which this project doesn't use.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => 480,
    overscan: 2,
    // The list starts below the banner, not at the top of the page.
    scrollMargin: listRef.current?.offsetTop ?? 0,
  })

  const virtualRows = virtualizer.getVirtualItems()
  const lastRowIndex = virtualRows.at(-1)?.index ?? -1

  useEffect(() => {
    // Load once the last loaded row is drawn. Not while a page is loading, and not after a failed page
    // (it would retry in a loop).
    if (lastRowIndex < rows.length - 1 || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return
    void fetchNextPage()
  }, [lastRowIndex, rows.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])

  if (isPending) {
    return (
      <div className={PRODUCT_GRID}>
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
      {/* Inline styles: these numbers change on every scroll, so Tailwind classes can't hold them. */}
      <div ref={listRef} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualRows.map((virtualRow) => (
          <div
            key={virtualRow.key}
            ref={virtualizer.measureElement}
            data-index={virtualRow.index}
            className={cn(PRODUCT_GRID, 'absolute top-0 left-0 w-full pb-4')}
            style={{ transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)` }}
          >
            {rows[virtualRow.index].map((product) => (
              <ProductCard key={product.id} product={product} actions={actions} />
            ))}
          </div>
        ))}
      </div>

      <div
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

type ProductCardProps = Readonly<{ product: Product; actions: ProductListProps['actions'] }>

function ProductCard({ product, actions }: ProductCardProps) {
  const queryClient = useQueryClient()
  const prefetch = () => void queryClient.prefetchQuery(productQueryOptions(product.id))

  // The link covers the picture, title and price, not the actions: a button inside a link is invalid HTML.
  return (
    <Card className="h-full pt-0 transition-shadow has-[a:hover]:shadow-lg has-[a:hover]:shadow-foreground/5">
      <Link
        to={generatePath(ROUTES.product, { id: String(product.id) })}
        onMouseEnter={prefetch}
        onFocus={prefetch}
        className="group flex flex-1 flex-col gap-4 rounded-t-xl outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
      >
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
            <h3 className="line-clamp-2 font-sans text-sm leading-snug font-medium group-hover:underline group-hover:underline-offset-4 sm:text-base">
              {product.title}
            </h3>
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
      </Link>
      <CardContent>{actions(product)}</CardContent>
    </Card>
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
      <CardContent>
        <Skeleton className="h-9 w-full" />
      </CardContent>
    </Card>
  )
}
