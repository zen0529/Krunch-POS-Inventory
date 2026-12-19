import { QueryClient } from '@tanstack/react-query';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (count, error) => count < 2 && error instanceof TypeError,
      },
      mutations: { retry: false },
    },
  });
}

export function clearAccessCache(client: QueryClient) {
  void client.cancelQueries();
  client.clear();
}
