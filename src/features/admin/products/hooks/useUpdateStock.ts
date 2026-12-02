import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import type { ProductsPage } from '@/features/shared/products/api/productsSchema'
import { setStockInList } from '../products'
import { patchProduct } from '../api/productsApi'

type ProductList = InfiniteData<ProductsPage>

// Optimistic: the table shows the new stock at once and rolls back if the server says no.
export function useUpdateStock() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, stock }: { id: number; stock: number }) => patchProduct(id, { stock }),
    onMutate: async ({ id, stock }) => {
      // A refetch that is already running would overwrite our change with the old value.
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.products.list() })
      const previous = queryClient.getQueryData<ProductList>(QUERY_KEYS.products.list())
      queryClient.setQueryData<ProductList>(QUERY_KEYS.products.list(), (old) => old && setStockInList(old, id, stock))
      return { previous }
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(QUERY_KEYS.products.list(), context?.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all }),
  })
}
