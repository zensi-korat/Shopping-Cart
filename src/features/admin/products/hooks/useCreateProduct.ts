import { useMutation, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { createProduct } from '../api/productsApi'

export function useCreateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createProduct,
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all }),
  })
}
