import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { readCategories, readProducts } from '../supabase/catalog';
import type { MenuFilters } from '../types';

export const catalogKey = (access: StoreAccess) =>
  ['catalog', access.storeId, access.userId, access.role] as const;
export const categoriesOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [...catalogKey(access), 'categories'],
    queryFn: ({ signal }) => readCategories(access.storeId, signal),
    staleTime: 30_000,
  });
export const productsOptions = (access: StoreAccess, filters: MenuFilters) =>
  queryOptions({
    queryKey: [...catalogKey(access), 'products', filters],
    queryFn: ({ signal }) => readProducts(access.storeId, filters, signal),
    staleTime: 30_000,
  });
export function invalidateCatalog(client: QueryClient, access: StoreAccess) {
  return Promise.all(
    ['catalog', 'recipes', 'pos'].map((domain) =>
      client.invalidateQueries({
        queryKey: [domain, access.storeId, access.userId, access.role],
      }),
    ),
  );
}
