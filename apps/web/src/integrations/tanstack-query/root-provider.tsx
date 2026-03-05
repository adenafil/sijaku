import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ThemeProvider } from '@/components/theme-provider';
import { getRequestHeaders } from '@tanstack/react-start/server';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 2,
      refetchOnWindowFocus: false,
      gcTime: 1000 * 60 * 30,
    },
    mutations: {
      retry: 1,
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
