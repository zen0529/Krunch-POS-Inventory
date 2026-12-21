import { queryOptions } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { readKitchenOrders, KitchenAccessError } from '../supabase/kitchen';
export const kitchenKey = (access: StoreAccess) =>
  ['orders', access.storeId, access.userId, access.role, 'kitchen'] as const;
export const kitchenOptions = (
  access: StoreAccess,
  date: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...kitchenKey(access), date, page],
    queryFn: ({ signal }) =>
      readKitchenOrders(access.storeId, date, page, signal),
    staleTime: 5_000,
    retry: (count, error) =>
      !(error instanceof KitchenAccessError) && count < 2,
  });
