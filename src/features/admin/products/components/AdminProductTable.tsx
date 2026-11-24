import { CircleAlert, Loader2, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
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
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { useProducts } from '@/features/shared/products/hooks/useProducts'
import { formatCategory, formatPrice } from '@/lib/format'
import { getErrorMessage } from '@/services/api'
import { useDeleteProduct } from '../hooks/useDeleteProduct'
import { useUpdateStock } from '../hooks/useUpdateStock'

export function AdminProductTable() {
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useProducts()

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

  const products = data?.pages.flatMap((page) => page.products) ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border">
        <Table>
          <TableHeader>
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
            {products.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </TableBody>
        </Table>
      </div>

      {data && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {products.length} of {data.pages[0].total}
          </span>
          {hasNextPage && (
            <Button variant="outline" size="sm" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
              {isFetchingNextPage && <Loader2 data-icon="inline-start" className="animate-spin" />}
              Load more
            </Button>
          )}
        </div>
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
