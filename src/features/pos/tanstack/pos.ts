import { queryOptions } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { readPosCatalog } from '../supabase/pos';
export const posKey = (access: StoreAccess) =>
  ['pos', access.storeId, access.userId, access.role] as const;
export const posCatalogOptions = (
  access: StoreAccess,
  search: string,
  categoryId: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...posKey(access), 'catalog', search, categoryId, page],
    queryFn: ({ signal }) =>
      readPosCatalog(access.storeId, search, categoryId, page, signal),
    staleTime: 5_000,
  });
export { invalidateSales as invalidateCheckout } from '@/lib/sale-cache';
