import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/services/api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retry once, only when trying again could help: no connection (0) or a server error (5xx).
      retry: (failureCount, error) =>
        failureCount < 1 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
  },
})
