import { useMutation, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { updateProduct } from '../api/productsApi'
import type { ProductBody } from '../api/productsSchema'

export function useUpdateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProductBody }) => updateProduct(id, body),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all }),
  })
}
