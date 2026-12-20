import { useRecoverableAction } from '@/lib/use-recoverable-action';
import { stockRequestSchema, countRequestSchema } from '../schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  saveItem,
  postStock,
  startCount,
  postCount,
  exportMovements,
} from '../supabase/inventory';
import {
  countOptions,
  inventoryOptions,
  itemOptions,
  itemRecipeUsageOptions,
  movementsOptions,
  invalidateInventory,
} from '../tanstack/inventory';
import type { InventoryFilters, MovementFilters } from '../types';

export function useInventory(access: StoreAccess, filters: InventoryFilters) {
  return useQuery(inventoryOptions(access, filters));
}
export function useInventoryItem(access: StoreAccess, itemId: string) {
  return useQuery(itemOptions(access, itemId));
}
export function useItemRecipeUsage(
  access: StoreAccess,
  itemId: string,
  page: number,
) {
  return useQuery(itemRecipeUsageOptions(access, itemId, page));
}
export function useMovements(
  access: StoreAccess,
  itemId: string,
  filters: MovementFilters,
) {
  return useQuery(movementsOptions(access, itemId, filters));
}
export function useExportMovements() {
  return useMutation({ mutationFn: exportMovements });
}
export function useCount(access: StoreAccess, countId: string) {
  return useQuery(countOptions(access, countId));
}
export function useSaveItem(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveItem,
    onSuccess: () => invalidateInventory(client, access),
  });
}
export function usePostStock(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.postStock.${access.storeId}.${access.userId}`,
    schema: stockRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postStock,
    invalidate: () => invalidateInventory(client, access),
  });
}
export function useStartCount() {
  return useMutation({ mutationFn: startCount });
}
export function usePostCount(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.postCount.${access.storeId}.${access.userId}`,
    schema: countRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postCount,
    invalidate: () => invalidateInventory(client, access),
  });
}
