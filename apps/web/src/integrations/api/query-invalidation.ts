import type { QueryClient, QueryKey } from '@tanstack/react-query'

/**
 * Invalidates a batch of related query keys after a mutation.
 * Keep call sites explicit so each mutation documents the cache surfaces it
 * makes stale.
 */
export function invalidateMany(queryClient: QueryClient, queryKeys: QueryKey[]) {
  return Promise.all(
    queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  )
}
