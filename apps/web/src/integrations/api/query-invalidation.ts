import type { QueryClient, QueryKey } from '@tanstack/react-query'

export function invalidateMany(queryClient: QueryClient, queryKeys: QueryKey[]) {
  return Promise.all(
    queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  )
}
