import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { accessKey, type StoreAccess } from '@/features/auth';
import { readBusiness } from '../supabase/business';
export const businessOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [
      'settings',
      access.storeId,
      access.userId,
      access.role,
      'business',
    ],
    queryFn: ({ signal }) => readBusiness(access.storeId, signal),
    staleTime: 30_000,
  });
export function invalidateBusiness(client: QueryClient, access: StoreAccess) {
  return Promise.all([
    client.invalidateQueries({
      queryKey: ['settings', access.storeId, access.userId, access.role],
    }),
    client.invalidateQueries({ queryKey: accessKey(access.userId) }),
  ]);
}
