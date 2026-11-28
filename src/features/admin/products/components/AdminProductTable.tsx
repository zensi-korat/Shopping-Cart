import { useVirtualizer } from '@tanstack/react-virtual'
import { CircleAlert, Loader2, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { generatePath, Link } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ADMIN_PRODUCT_ROW_HEIGHT } from '@/constants/products'
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { useProducts } from '@/features/shared/products/hooks/useProducts'
import { formatCategory, formatPrice } from '@/lib/format'
import { getErrorMessage } from '@/services/api'
import { useDeleteProduct } from '../hooks/useDeleteProduct'
import { useUpdateStock } from '../hooks/useUpdateStock'

export function AdminProductTable() {
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useProducts()
  const scrollRef = useRef<HTMLDivElement>(null)

  const products = data?.pages.flatMap((page) => page.products) ?? []

  // The warning is about the React Compiler, which this project doesn't use.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: products.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ADMIN_PRODUCT_ROW_HEIGHT,
    overscan: 5,
  })

  const virtualRows = virtualizer.getVirtualItems()
  const lastRowIndex = virtualRows.at(-1)?.index ?? -1

  useEffect(() => {
    // Load once the last loaded row is drawn. Not while a page is loading, and not after a failed page
    // (it would retry in a loop).
    if (lastRowIndex < products.length - 1 || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return
    void fetchNextPage()
  }, [lastRowIndex, products.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])

  if (!isPending && !data) {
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

  const paddingTop = virtualRows[0]?.start ?? 0
  const paddingBottom = virtualizer.getTotalSize() - (virtualRows.at(-1)?.end ?? 0)

  return (
    <div className="flex flex-col gap-4">
      {/* shadcn's Table has its own overflow wrapper; turning it off lets the header stick to this box. */}
      <div
        ref={scrollRef}
        className="max-h-[70vh] overflow-auto rounded-xl border *:data-[slot=table-container]:overflow-visible"
      >
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-center">Stock</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending &&
              Array.from({ length: 5 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-10 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isPending && products.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                  No products yet.
                </TableCell>
              </TableRow>
            )}
            {/* Spacer rows: a <tr> can't be moved with translateY without breaking the table's columns. */}
            {paddingTop > 0 && (
              <tr>
                <td colSpan={4} style={{ height: paddingTop }} />
              </tr>
            )}
            {virtualRows.map((virtualRow) => {
              const product = products[virtualRow.index]
              return <ProductRow key={product.id} product={product} />
            })}
            {paddingBottom > 0 && (
              <tr>
                <td colSpan={4} style={{ height: paddingBottom }} />
              </tr>
            )}
          </TableBody>
        </Table>

        <div
          role="status"
          className="flex flex-wrap items-center justify-center gap-3 py-3 text-center text-sm text-muted-foreground"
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
                <span className="font-medium text-foreground">Couldn't load more products.</span>{' '}
                {getErrorMessage(error)}
              </span>
              <Button variant="outline" size="sm" onClick={() => void fetchNextPage()}>
                Retry
              </Button>
            </>
          )}
        </div>
      </div>

      {data && (
        <p className="text-sm text-muted-foreground">
          Showing {products.length} of {data.pages[0].total}
        </p>
      )}
    </div>
  )
}

type ProductRowProps = Readonly<{ product: Product }>

function ProductRow({ product }: ProductRowProps) {
  const updateStock = useUpdateStock()
  const deleteProduct = useDeleteProduct()

  const changeStock = (stock: number) =>
    updateStock.mutate({ id: product.id, stock }, { onError: (error) => toast.error(getErrorMessage(error)) })

  const remove = () =>
    deleteProduct.mutate(product.id, {
      onSuccess: () => toast.success(`Deleted "${product.title}"`),
      onError: (error) => toast.error(getErrorMessage(error)),
    })

  return (
    <TableRow className={deleteProduct.isPending ? 'opacity-50' : undefined}>
      <TableCell>
        <div className="flex items-center gap-3">
          <img
            src={product.thumbnail}
            alt=""
            className="size-10 shrink-0 rounded-lg bg-secondary object-contain p-0.5"
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{product.title}</span>
            <span className="text-xs text-muted-foreground">{formatCategory(product.category)}</span>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatPrice(product.price)}</TableCell>
      <TableCell>
        <div className="flex items-center justify-center gap-1">
          <Button
            variant="outline"
            size="icon-xs"
            aria-label={`One less ${product.title}`}
            disabled={product.stock === 0}
            onClick={() => changeStock(product.stock - 1)}
          >
            <Minus />
          </Button>
          <span className="w-10 text-center tabular-nums">{product.stock}</span>
          <Button
            variant="outline"
            size="icon-xs"
            aria-label={`One more ${product.title}`}
            onClick={() => changeStock(product.stock + 1)}
          >
            <Plus />
          </Button>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon-sm" asChild>
            <Link
              to={generatePath(ROUTES.admin.editProduct, { id: String(product.id) })}
              aria-label={`Edit ${product.title}`}
            >
              <Pencil />
            </Link>
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${product.title}`}
                disabled={deleteProduct.isPending}
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete "{product.title}"?</AlertDialogTitle>
                <AlertDialogDescription>
                  It disappears from the shop. Restarting the server brings all products back.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={remove}>
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </TableCell>
    </TableRow>
  )
}
