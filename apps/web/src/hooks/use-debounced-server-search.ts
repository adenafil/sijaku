import { useEffect, useState } from 'react'

export interface UseDebouncedServerSearchOptions {
  delayMs?: number
  initialPage?: number
  initialPageSize?: number
}

/**
 * Coordinates server-side search input with pagination state. Search changes
 * debounce before updating the query sent to the API and reset pagination to
 * the first page once the debounced value is applied.
 */
export function useDebouncedServerSearch(
  options: UseDebouncedServerSearchOptions = {},
) {
  const {
    delayMs = 500,
    initialPage = 1,
    initialPageSize = 25,
  } = options
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [pageSizeState, setPageSizeState] = useState(initialPageSize)
  const isSearchSettling = searchQuery !== debouncedSearchQuery

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
      setCurrentPage(1)
    }, delayMs)

    return () => window.clearTimeout(timer)
  }, [delayMs, searchQuery])

  const setPageSize = (pageSize: number) => {
    setPageSizeState(pageSize)
    setCurrentPage(1)
  }

  return {
    searchQuery,
    debouncedSearchQuery,
    currentPage,
    pageSize: pageSizeState,
    isSearchSettling,
    setSearchQuery,
    setCurrentPage,
    setPageSize,
  }
}
