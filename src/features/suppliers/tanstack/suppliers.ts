import { queryOptions } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { readSuppliers } from '../supabase/suppliers';

export const suppliersKey = (access: StoreAccess) =>
  ['suppliers', access.storeId, access.userId, access.role] as const;
export const suppliersOptions = (
  access: StoreAccess,
  search: string,
  page: number,
  active: boolean,
) =>
  queryOptions({
    queryKey: [...suppliersKey(access), search, page, active],
    queryFn: ({ signal }) =>
      readSuppliers(access.storeId, search, page, active, signal),
    staleTime: 30_000,
  });
