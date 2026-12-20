import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { invalidateInventory } from '@/features/inventory';
import { readBatches, readProductionRecipes } from '../supabase/production';
export const productionKey = (access: StoreAccess) =>
  ['production', access.storeId, access.userId, access.role] as const;
export const productionRecipesOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [...productionKey(access), 'recipes'],
    queryFn: ({ signal }) => readProductionRecipes(access.storeId, signal),
    staleTime: 30_000,
  });
export const batchesOptions = (
  access: StoreAccess,
  page: number,
  from: string,
  through: string,
) =>
  queryOptions({
    queryKey: [...productionKey(access), 'batches', page, from, through],
    queryFn: ({ signal }) =>
      readBatches(access.storeId, page, from, through, signal),
    staleTime: 5_000,
  });
export function invalidateProduction(client: QueryClient, access: StoreAccess) {
  return Promise.all([
    client.invalidateQueries({ queryKey: productionKey(access) }),
    invalidateInventory(client, access),
  ]);
}
