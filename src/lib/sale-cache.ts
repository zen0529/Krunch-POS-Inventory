import type { QueryClient } from '@tanstack/react-query';
export function invalidateSales(
  client: QueryClient,
  access: { storeId: string; userId: string; role: string },
) {
  return Promise.all(
    [
      'orders',
      'inventory',
      'purchases',
      'recipes',
      'pos',
      'register',
      'dashboard',
      'reports',
    ].map((domain) =>
      client.invalidateQueries({
        queryKey: [domain, access.storeId, access.userId, access.role],
      }),
    ),
  );
}
