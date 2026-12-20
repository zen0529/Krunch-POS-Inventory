import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  readOwnShift,
  readShifts,
  readShift,
  readRegisterMovements,
  readOpenDrawers,
} from '../supabase/register';
export const registerKey = (access: StoreAccess) =>
  ['register', access.storeId, access.userId, access.role] as const;
export const ownShiftOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [...registerKey(access), 'own-open'],
    queryFn: ({ signal }) =>
      readOwnShift(access.storeId, access.userId, signal),
    staleTime: 5_000,
  });
export const shiftsOptions = (access: StoreAccess, page: number) =>
  queryOptions({
    queryKey: [...registerKey(access), 'list', page],
    queryFn: ({ signal }) => readShifts(access.storeId, page, signal),
    staleTime: 5_000,
  });
export const shiftOptions = (access: StoreAccess, id: string) =>
  queryOptions({
    queryKey: [...registerKey(access), 'detail', id],
    queryFn: ({ signal }) => readShift(access.storeId, id, signal),
    enabled: !!id,
    staleTime: 5_000,
  });
export const registerMovementsOptions = (
  access: StoreAccess,
  id: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...registerKey(access), 'movements', id, page],
    queryFn: ({ signal }) =>
      readRegisterMovements(access.storeId, id, page, signal),
    enabled: !!id,
    staleTime: 5_000,
  });
export function invalidateRegister(client: QueryClient, access: StoreAccess) {
  return Promise.all(
    ['register', 'pos', 'dashboard', 'reports'].map((domain) =>
      client.invalidateQueries({
        queryKey: [domain, access.storeId, access.userId, access.role],
      }),
    ),
  );
}
export const openDrawersOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [...registerKey(access), 'all-open'],
    queryFn: ({ signal }) => readOpenDrawers(access.storeId, signal),
    enabled: access.role === 'owner',
    staleTime: 5_000,
  });
