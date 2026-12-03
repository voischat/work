import type { UserModule } from '~/types'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { shouldRetryQuery } from '~/utils/queryRetry'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
      staleTime: 60_000,
    },
  },
})

export const install: UserModule = ({ app }) => {
  app.use(VueQueryPlugin, { queryClient })
}
