import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  readItemRecipeUsage,
  readInventory,
  readItem,
  readMovements,
  readCount,
} from '../supabase/inventory';
import type { InventoryFilters, MovementFilters } from '../types';

export const inventoryKey = (access: StoreAccess) =>
  ['inventory', access.storeId, access.userId, access.role] as const;
export const inventoryOptions = (
  access: StoreAccess,
  filters: InventoryFilters,
) =>
  queryOptions({
    queryKey: [...inventoryKey(access), 'list', filters],
    queryFn: ({ signal }) => readInventory(access.storeId, filters, signal),
    staleTime: 5_000,
  });
export const itemOptions = (access: StoreAccess, itemId: string) =>
  queryOptions({
    queryKey: [...inventoryKey(access), 'item', itemId],
    queryFn: ({ signal }) => readItem(access.storeId, itemId, signal),
    staleTime: 5_000,
  });
export const itemRecipeUsageOptions = (
  access: StoreAccess,
  itemId: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...inventoryKey(access), 'recipes', itemId, page],
    queryFn: ({ signal }) =>
      readItemRecipeUsage(access.storeId, itemId, page, signal),
    staleTime: 30_000,
  });
export const movementsOptions = (
  access: StoreAccess,
  itemId: string,
  filters: MovementFilters,
) =>
  queryOptions({
    queryKey: [...inventoryKey(access), 'movements', itemId, filters],
    queryFn: ({ signal }) =>
      readMovements(access.storeId, itemId, filters, signal),
    staleTime: 5_000,
  });
export const countOptions = (access: StoreAccess, countId: string) =>
  queryOptions({
    queryKey: [...inventoryKey(access), 'count', countId],
    queryFn: ({ signal }) => readCount(access.storeId, countId, signal),
    enabled: !!countId,
  });
export async function invalidateInventory(
  client: QueryClient,
  access: StoreAccess,
) {
  await Promise.all(
    ['inventory', 'purchases', 'recipes', 'pos', 'dashboard', 'reports'].map(
      (domain) =>
        client.invalidateQueries({
          queryKey: [domain, access.storeId, access.userId, access.role],
        }),
    ),
  );
}
