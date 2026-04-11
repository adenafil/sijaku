import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ThemeProvider } from '@/components/theme-provider';
import {
  AUTH_SESSION_QUERY_KEY,
  isAuthExpiredError,
} from '@/lib/auth-state';

function handleUnauthorizedError(error: unknown) {
  if (typeof window === 'undefined' || !isAuthExpiredError(error)) {
    return;
  }

  queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null);
  void queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: handleUnauthorizedError,
  }),
  mutationCache: new MutationCache({
    onError: handleUnauthorizedError,
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: (failureCount, error) =>
        !isAuthExpiredError(error) && failureCount < 2,
      refetchOnWindowFocus: false,
      gcTime: 1000 * 60 * 30,
    },
    mutations: {
      retry: (failureCount, error) =>
        !isAuthExpiredError(error) && failureCount < 1,
    },
  },
});

export function getContext() {
  return {
    queryClient,
  };
}

export function Provider({
  children,
  queryClient: _queryClient,
}: {
  children: React.ReactNode;
  queryClient: QueryClient;
}) {
  return (
    <QueryClientProvider client={_queryClient}>
      <ThemeProvider defaultTheme="light">{children}</ThemeProvider>
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
}
